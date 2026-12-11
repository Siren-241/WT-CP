import { randomUUID } from "node:crypto";
import {
  generateAuthenticationOptions,
  generateRegistrationOptions,
  verifyAuthenticationResponse,
  verifyRegistrationResponse,
} from "@simplewebauthn/server";
import { asyncHandler } from "../utils/asyncHandler.js";
import { ApiError } from "../utils/ApiError.js";
import { ApiResponse } from "../utils/ApiResponse.js";
import { getClient, query } from "../db/index.js";
import { EmployeeModel } from "../models/employee.model.js";
import { ShiftModel } from "../models/shift.model.js";
import {
  calculateShiftAttendance,
  getPlantISODate,
  truncateEarlyArrival,
} from "../utils/attendance.js";

const CHALLENGE_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getWebAuthnConfig() {
  const rpName = process.env.WEBAUTHN_RP_NAME || "HR Dashboard";
  const rpID = process.env.WEBAUTHN_RP_ID || "localhost";
  const origin = process.env.WEBAUTHN_ORIGIN || "http://localhost:3000";
  const parsedOrigin = new URL(origin);
  const rpMatchesOrigin =
    parsedOrigin.hostname === rpID || parsedOrigin.hostname.endsWith(`.${rpID}`);

  if (
    parsedOrigin.origin !== origin ||
    !rpMatchesOrigin ||
    (process.env.NODE_ENV === "production" &&
      (!process.env.WEBAUTHN_RP_ID ||
        !process.env.WEBAUTHN_ORIGIN ||
        parsedOrigin.protocol !== "https:"))
  ) {
    throw new ApiError(500, "WebAuthn RP ID and origin are not configured correctly");
  }

  return { rpName, rpID, origin };
}

function validateChallengeId(challengeId) {
  if (typeof challengeId !== "string" || !CHALLENGE_ID_PATTERN.test(challengeId)) {
    throw new ApiError(400, "A valid challengeId is required");
  }
}

function validateCredentialResponse(response) {
  if (
    !response ||
    typeof response !== "object" ||
    typeof response.id !== "string" ||
    !response.response ||
    typeof response.response !== "object"
  ) {
    throw new ApiError(400, "A valid WebAuthn credential response is required");
  }
}

async function findActiveEmployee(employeeCode) {
  if (typeof employeeCode !== "string" || !employeeCode.trim()) {
    throw new ApiError(400, "employeeCode is required");
  }

  const employee = await EmployeeModel.findByCode(employeeCode.trim());
  if (!employee) {
    throw new ApiError(404, `Employee '${employeeCode.trim()}' was not found`);
  }
  if (!employee.is_active) {
    throw new ApiError(403, "Passkeys cannot be enrolled for an inactive employee");
  }

  return employee;
}

async function saveChallenge(challenge, purpose, employeeCode = null) {
  const challengeId = randomUUID();
  await query("DELETE FROM webauthn_challenges WHERE expires_at <= NOW()");
  await query(
    `INSERT INTO webauthn_challenges (id, challenge, purpose, employee_code, expires_at)
     VALUES ($1, $2, $3, $4, NOW() + INTERVAL '5 minutes')`,
    [challengeId, challenge, purpose, employeeCode]
  );
  return challengeId;
}

async function withTransaction(work) {
  const client = await getClient();
  let transactionStarted = false;
  try {
    await client.query("BEGIN");
    transactionStarted = true;
    const result = await work(client);
    await client.query("COMMIT");
    transactionStarted = false;
    return result;
  } catch (error) {
    if (transactionStarted) {
      await client.query("ROLLBACK");
    }
    throw error;
  } finally {
    client.release();
  }
}

function formatEmployee(employee) {
  return {
    employeeCode: employee.employee_code,
    name: [employee.first_name, employee.last_name].filter(Boolean).join(" ") || employee.employee_code,
    departmentCode: employee.department_code,
  };
}

export const getPasskeyEnrollments = asyncHandler(async (_req, res) => {
  const result = await query(
    `SELECT e.employee_code AS "employeeCode",
            e.first_name AS "firstName",
            e.last_name AS "lastName",
            e.department_code AS "departmentCode",
            COUNT(c.credential_id)::int AS "credentialCount",
            MAX(c.created_at) AS "lastEnrolledAt"
     FROM employees e
     LEFT JOIN employee_webauthn_credentials c ON c.employee_code = e.employee_code
     WHERE e.is_active = TRUE
     GROUP BY e.employee_code, e.first_name, e.last_name, e.department_code
     ORDER BY e.first_name, e.last_name, e.employee_code`
  );

  return res.status(200).json(
    new ApiResponse(200, result.rows, "Employee passkey enrollment status retrieved")
  );
});

export const createRegistrationOptions = asyncHandler(async (req, res) => {
  const employee = await findActiveEmployee(req.body?.employeeCode);
  const { rpName, rpID } = getWebAuthnConfig();
  const existingCredentials = await query(
    `SELECT credential_id, transports
     FROM employee_webauthn_credentials
     WHERE employee_code = $1`,
    [employee.employee_code]
  );
  if (existingCredentials.rowCount) {
    throw new ApiError(409, "This employee already has a Windows Hello passkey enrolled");
  }
  const options = await generateRegistrationOptions({
    rpName,
    rpID,
    userName: employee.employee_code,
    userID: Buffer.from(employee.employee_code, "utf8"),
    userDisplayName:
      [employee.first_name, employee.last_name].filter(Boolean).join(" ") || employee.employee_code,
    attestationType: "none",
    supportedAlgorithmIDs: [-7, -257],
    preferredAuthenticatorType: "localDevice",
    authenticatorSelection: {
      authenticatorAttachment: "platform",
      residentKey: "required",
      userVerification: "required",
    },
    excludeCredentials: existingCredentials.rows.map((credential) => ({
      id: credential.credential_id,
      transports: credential.transports || [],
    })),
  });
  const challengeId = await saveChallenge(
    options.challenge,
    "REGISTRATION",
    employee.employee_code
  );

  return res.status(200).json(
    new ApiResponse(200, { challengeId, options }, "Windows Hello enrollment options created")
  );
});

export const verifyRegistration = asyncHandler(async (req, res) => {
  const { challengeId, response } = req.body || {};
  validateChallengeId(challengeId);
  validateCredentialResponse(response);

  const challengeResult = await query(
    `SELECT challenge, employee_code
     FROM webauthn_challenges
     WHERE id = $1
       AND purpose = 'REGISTRATION'
       AND expires_at > NOW()`,
    [challengeId]
  );
  const pendingChallenge = challengeResult.rows[0];
  if (!pendingChallenge) {
    throw new ApiError(400, "Enrollment challenge is expired or has already been used");
  }

  const employee = await findActiveEmployee(pendingChallenge.employee_code);
  const { origin, rpID } = getWebAuthnConfig();
  let verification;
  try {
    verification = await verifyRegistrationResponse({
      response,
      expectedChallenge: pendingChallenge.challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      supportedAlgorithmIDs: [-7, -257],
    });
  } catch (error) {
    throw new ApiError(400, `Windows Hello enrollment verification failed: ${error.message}`);
  }

  if (!verification.verified || !verification.registrationInfo.userVerified) {
    throw new ApiError(400, "Windows Hello did not verify the enrolled employee");
  }

  const { credential, credentialDeviceType, credentialBackedUp } =
    verification.registrationInfo;
  const userHandle = Buffer.from(employee.employee_code, "utf8");
  const transports = credential.transports || response.response.transports || [];

  await withTransaction(async (client) => {
    const consumedChallenge = await client.query(
      `DELETE FROM webauthn_challenges
       WHERE id = $1
         AND challenge = $2
         AND purpose = 'REGISTRATION'
         AND employee_code = $3
         AND expires_at > NOW()
       RETURNING id`,
      [challengeId, pendingChallenge.challenge, employee.employee_code]
    );
    if (!consumedChallenge.rowCount) {
      throw new ApiError(409, "Enrollment challenge was already used; please try again");
    }

    const activeEmployee = await client.query(
      `SELECT employee_code
       FROM employees
       WHERE employee_code = $1 AND is_active = TRUE
       FOR UPDATE`,
      [employee.employee_code]
    );
    if (!activeEmployee.rowCount) {
      throw new ApiError(403, "Employee is no longer active");
    }

    const employeeCredential = await client.query(
      `SELECT credential_id
       FROM employee_webauthn_credentials
       WHERE employee_code = $1
       FOR UPDATE`,
      [employee.employee_code]
    );
    if (employeeCredential.rowCount) {
      throw new ApiError(409, "This employee already has a Windows Hello passkey enrolled");
    }

    const savedCredential = await client.query(
      `INSERT INTO employee_webauthn_credentials (
         credential_id,
         employee_code,
         user_handle,
         public_key,
         signature_counter,
         transports,
         device_type,
         backed_up
       ) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (credential_id) DO NOTHING
       RETURNING credential_id`,
      [
        credential.id,
        employee.employee_code,
        userHandle,
        Buffer.from(credential.publicKey),
        credential.counter,
        transports,
        credentialDeviceType,
        credentialBackedUp,
      ]
    );
    if (!savedCredential.rowCount) {
      throw new ApiError(409, "This Windows Hello passkey is already enrolled");
    }
  });

  return res.status(201).json(
    new ApiResponse(
      201,
      { employee: formatEmployee(employee), credentialId: credential.id },
      "Windows Hello passkey enrolled successfully"
    )
  );
});

export const createAuthenticationOptions = asyncHandler(async (_req, res) => {
  const enrollmentResult = await query(
    `SELECT EXISTS (
       SELECT 1
       FROM employee_webauthn_credentials c
       JOIN employees e ON e.employee_code = c.employee_code
       WHERE e.is_active = TRUE
     ) AS has_enrolled_employee`
  );
  if (!enrollmentResult.rows[0].has_enrolled_employee) {
    throw new ApiError(
      409,
      "No active employee passkeys are enrolled. HR must enroll employees at /hr/passkeys before using this terminal."
    );
  }

  const { rpID } = getWebAuthnConfig();
  const options = await generateAuthenticationOptions({
    rpID,
    userVerification: "required",
  });
  const challengeId = await saveChallenge(options.challenge, "AUTHENTICATION");

  return res.status(200).json(
    new ApiResponse(200, { challengeId, options }, "Windows Hello verification options created")
  );
});

async function recordVerifiedPunch(employeeCode, credentialId, newCounter, challengeId, challenge) {
  return withTransaction(async (client) => {
    const consumedChallenge = await client.query(
      `DELETE FROM webauthn_challenges
       WHERE id = $1
         AND challenge = $2
         AND purpose = 'AUTHENTICATION'
         AND employee_code IS NULL
         AND expires_at > NOW()
       RETURNING id`,
      [challengeId, challenge]
    );
    if (!consumedChallenge.rowCount) {
      throw new ApiError(409, "Verification challenge is expired or has already been used");
    }

    const credentialResult = await client.query(
      `SELECT employee_code, signature_counter
       FROM employee_webauthn_credentials
       WHERE credential_id = $1
       FOR UPDATE`,
      [credentialId]
    );
    const storedCredential = credentialResult.rows[0];
    if (
      !storedCredential ||
      storedCredential.employee_code !== employeeCode
    ) {
      throw new ApiError(401, "The verified passkey is no longer enrolled");
    }

    const counterUpdate = await client.query(
      `UPDATE employee_webauthn_credentials
       SET signature_counter = $1, last_used_at = NOW(), updated_at = NOW()
       WHERE credential_id = $2
         AND signature_counter = $3`,
      [newCounter, credentialId, storedCredential.signature_counter]
    );
    if (!counterUpdate.rowCount) {
      throw new ApiError(409, "Passkey was used concurrently; please scan again");
    }

    const employeeResult = await client.query(
      `SELECT employee_code, first_name, last_name, department_code, shift_id
       FROM employees
       WHERE employee_code = $1 AND is_active = TRUE
       FOR UPDATE`,
      [employeeCode]
    );
    const employee = employeeResult.rows[0];
    if (!employee) {
      throw new ApiError(403, "Employee account is inactive");
    }

    const shift = employee.shift_id ? await ShiftModel.findById(employee.shift_id) : null;
    const activeSessionResult = await client.query(
      `SELECT id, source, check_in_time, total_regular_minutes, total_overtime_minutes
       FROM attendance_sessions
       WHERE employee_code = $1
         AND status = 'IN_PROGRESS'
         AND check_out_time IS NULL
       ORDER BY check_in_time DESC
       LIMIT 1
       FOR UPDATE`,
      [employeeCode]
    );
    const activeSession = activeSessionResult.rows[0];
    if (activeSession && activeSession.source !== "HARDWARE") {
      throw new ApiError(
        409,
        "An active attendance session exists on another channel; use that channel to check out"
      );
    }

    let action;
    let session;
    if (activeSession) {
      action = "CHECK_OUT";
      const checkOutTime = new Date().toISOString();
      const priorWorkedMinutes =
        (Number(activeSession.total_regular_minutes) || 0) +
        (Number(activeSession.total_overtime_minutes) || 0);
      const {
        totalRegularMinutes,
        totalOvertimeMinutes,
        status,
        needsHrReview,
        hrReviewReason,
      } = calculateShiftAttendance(
        activeSession.check_in_time,
        checkOutTime,
        shift,
        priorWorkedMinutes
      );
      const updatedSession = await client.query(
        `UPDATE attendance_sessions
         SET check_out_time = $1,
             total_regular_minutes = $2,
             total_overtime_minutes = $3,
             status = $4,
             needs_hr_review = $5,
             hr_review_reason = $6,
             updated_at = NOW()
         WHERE id = $7 AND check_out_time IS NULL
         RETURNING id, check_in_time, check_out_time, status,
                   total_regular_minutes, total_overtime_minutes,
                   needs_hr_review, hr_review_reason`,
        [
          checkOutTime,
          totalRegularMinutes,
          totalOvertimeMinutes,
          status,
          Boolean(needsHrReview),
          hrReviewReason || null,
          activeSession.id,
        ]
      );
      session = updatedSession.rows[0];
      if (!session) {
        throw new ApiError(409, "Attendance session changed before check-out; please scan again");
      }
    } else {
      action = "CHECK_IN";
      const now = new Date();
      const attendanceDate = getPlantISODate(now);

      const leaveResult = await client.query(
        `SELECT id, leave_type
         FROM employee_leaves
         WHERE employee_code = $1
           AND status = 'APPROVED'
           AND start_date <= $2::date
           AND end_date >= $2::date
         LIMIT 1`,
        [employeeCode, attendanceDate]
      );
      if (leaveResult.rows[0]) {
        throw new ApiError(
          409,
          `Check-in blocked: you have an approved ${leaveResult.rows[0].leave_type} leave on ${attendanceDate}.`
        );
      }

      const existingTodayResult = await client.query(
        `SELECT id, status, check_out_time, total_regular_minutes, total_overtime_minutes
         FROM attendance_sessions
         WHERE employee_code = $1
           AND attendance_date = $2::date
         LIMIT 1
         FOR UPDATE`,
        [employeeCode, attendanceDate]
      );
      const existingToday = existingTodayResult.rows[0];

      if (existingToday) {
        if (existingToday.status === "ON_LEAVE") {
          throw new ApiError(409, `Check-in blocked: employee is ON_LEAVE on ${attendanceDate}.`);
        }
        if (existingToday.status === "ABSENT" && existingToday.check_out_time === null) {
          throw new ApiError(
            409,
            `Attendance for ${attendanceDate} is marked ABSENT. Contact HR to reopen.`
          );
        }

        const priorWorkedMinutes =
          (Number(existingToday.total_regular_minutes) || 0) +
          (Number(existingToday.total_overtime_minutes) || 0);
        const resumedResult = await client.query(
          `UPDATE attendance_sessions
           SET check_in_time = $1,
               check_out_time = NULL,
               source = 'HARDWARE',
               total_regular_minutes = $2,
               total_overtime_minutes = 0,
               status = 'IN_PROGRESS',
               needs_hr_review = FALSE,
               hr_review_reason = NULL,
               resume_count = COALESCE(resume_count, 0) + 1,
               updated_at = NOW()
           WHERE id = $3
           RETURNING id, check_in_time, check_out_time, status,
                     total_regular_minutes, total_overtime_minutes`,
          [now.toISOString(), priorWorkedMinutes, existingToday.id]
        );
        session = resumedResult.rows[0];
      } else {
        const checkInTime = shift?.start_time
          ? truncateEarlyArrival(now, shift.start_time, attendanceDate)
          : now;
        const createdSession = await client.query(
          `INSERT INTO attendance_sessions (
             employee_code, attendance_date, source, check_in_time, status, created_at, updated_at
           ) VALUES ($1, $2, 'HARDWARE', $3, 'IN_PROGRESS', NOW(), NOW())
           RETURNING id, check_in_time, check_out_time, status,
                     total_regular_minutes, total_overtime_minutes`,
          [employeeCode, attendanceDate, checkInTime.toISOString()]
        );
        session = createdSession.rows[0];
      }
    }

    return {
      action,
      employee: formatEmployee(employee),
      session: {
        sessionId: session.id,
        checkInTime: session.check_in_time,
        checkOutTime: session.check_out_time,
        status: session.status,
        totalRegularMinutes: session.total_regular_minutes,
        totalOvertimeMinutes: session.total_overtime_minutes,
      },
    };
  });
}

export const verifyAuthentication = asyncHandler(async (req, res) => {
  const { challengeId, response } = req.body || {};
  validateChallengeId(challengeId);
  validateCredentialResponse(response);

  const challengeResult = await query(
    `SELECT challenge
     FROM webauthn_challenges
     WHERE id = $1
       AND purpose = 'AUTHENTICATION'
       AND expires_at > NOW()`,
    [challengeId]
  );
  const challenge = challengeResult.rows[0]?.challenge;
  if (!challenge) {
    throw new ApiError(400, "Verification challenge is expired or has already been used");
  }

  const credentialResult = await query(
    `SELECT c.credential_id,
            c.employee_code,
            c.user_handle,
            c.public_key,
            c.signature_counter,
            c.transports,
            e.is_active
     FROM employee_webauthn_credentials c
     JOIN employees e ON e.employee_code = c.employee_code
     WHERE c.credential_id = $1`,
    [response.id]
  );
  const credential = credentialResult.rows[0];
  if (!credential) {
    throw new ApiError(401, "No enrolled Windows Hello passkey matched this scan");
  }
  if (!credential.is_active) {
    throw new ApiError(403, "Employee account is inactive");
  }

  const userHandle = response.response.userHandle;
  if (userHandle !== undefined && userHandle !== null && typeof userHandle !== "string") {
    throw new ApiError(400, "The passkey user handle is invalid");
  }
  if (
    userHandle &&
    !Buffer.from(userHandle, "base64url").equals(Buffer.from(credential.user_handle))
  ) {
    throw new ApiError(401, "The passkey user handle does not match its enrolled employee");
  }

  const { origin, rpID } = getWebAuthnConfig();
  let verification;
  try {
    verification = await verifyAuthenticationResponse({
      response,
      expectedChallenge: challenge,
      expectedOrigin: origin,
      expectedRPID: rpID,
      requireUserVerification: true,
      credential: {
        id: credential.credential_id,
        publicKey: new Uint8Array(Buffer.from(credential.public_key)),
        counter: Number(credential.signature_counter),
        transports: credential.transports || [],
      },
    });
  } catch (error) {
    console.warn("Windows Hello authentication verification failed:", error.message);
    throw new ApiError(401, "Windows Hello verification failed; please try again");
  }

  if (!verification.verified || !verification.authenticationInfo.userVerified) {
    throw new ApiError(401, "Windows Hello did not verify the employee");
  }

  const result = await recordVerifiedPunch(
    credential.employee_code,
    credential.credential_id,
    verification.authenticationInfo.newCounter,
    challengeId,
    challenge
  );

  return res.status(200).json(
    new ApiResponse(
      200,
      result,
      result.action === "CHECK_IN" ? "Attendance check-in recorded" : "Attendance check-out recorded"
    )
  );
});
