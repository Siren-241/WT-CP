import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Camera,
  CheckCircle,
  Clock,
  CloudArrowUp,
  Compass,
  CurrencyInr,
  DeviceMobile,
  FloppyDisk,
  GlobeHemisphereWest,
  Hourglass,
  MapPin,
  SignOut,
  VideoCameraSlash,
} from '@phosphor-icons/react';
import { useAuth } from '@auth/useAuth';
import { ENV } from '@config/env';
import { useToast } from '@context/toastState';
import attendanceService, {
  saveLocalSessionCache,
  getLocalSessionCache,
} from '@api/attendanceService';
import api from '@api/axiosInstance';
import employeeService from '@api/employeeService';
import {
  ATTENDANCE_STATUS_META,
  TRACKING_STATES,
} from '@config/roles';
import {
  formatCurrency,
  formatDate,
  formatDuration,
  formatSourceLabel,
  formatTime,
  formatTimer,
  toISODate,
} from '@utils/formatters';
import { calculateSalarySummary } from '@utils/payroll';
import { parseApiError } from '@utils/errorHandler';
import Button from '@components/Button';
import Badge from '@components/Badge';
import Banner from '@components/Banner';
import ConfirmDialog from '@components/ConfirmDialog';
import Modal from '@components/Modal';
import SegmentedControl from '@components/SegmentedControl';
import { Skeleton } from '@components/FeedbackPrimitives';
import './DashboardPage.css';

const PING_INTERVAL_MS = 300_000;
const MAX_QUEUED_PINGS = 50;

function getPingQueueKey(employeeCode) {
  return `attendance_ping_queue_${employeeCode}`;
}

function readPingQueue(employeeCode) {
  if (!employeeCode) return [];
  try {
    const raw = localStorage.getItem(getPingQueueKey(employeeCode));
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writePingQueue(employeeCode, pings) {
  if (!employeeCode) return;
  try {
    localStorage.setItem(
      getPingQueueKey(employeeCode),
      JSON.stringify(pings.slice(-MAX_QUEUED_PINGS))
    );
  } catch {
    // Ignore storage quota errors
  }
}

function getCurrentPositionOptional() {
  return new Promise((resolve) => {
    if (!navigator.geolocation) {
      resolve({ status: 'unavailable', lat: null, lng: null });
      return;
    }
    navigator.geolocation.getCurrentPosition(
      (pos) =>
        resolve({
          status: 'granted',
          lat: Number(pos.coords.latitude.toFixed(6)),
          lng: Number(pos.coords.longitude.toFixed(6)),
        }),
      (err) => {
        if (err.code === 1) resolve({ status: 'denied', lat: null, lng: null });
        else resolve({ status: 'error', lat: null, lng: null });
      },
      { enableHighAccuracy: true, timeout: 7000, maximumAge: 60_000 }
    );
  });
}

export default function DashboardPage() {
  const { user } = useAuth();
  const { notify } = useToast();
  const employeeCode = user?.employeeCode || '';

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [accessNotice, setAccessNotice] = useState('');

  const [profile, setProfile] = useState(null);
  const [shift, setShift] = useState(null);
  const [department, setDepartment] = useState(null);
  const [settings, setSettings] = useState(null);
  const [monthRecords, setMonthRecords] = useState([]);
  const [monthLeaves, setMonthLeaves] = useState([]);

  // Active session & timer
  const [activeSession, setActiveSession] = useState(null);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [serverOnline, setServerOnline] = useState(true);
  const serverOnlineRef = useRef(true);
  const [workState, setWorkState] = useState('WORKING');
  const [stateNoticeSeconds, setStateNoticeSeconds] = useState(null);
  const graceExpirySentRef = useRef(false);
  const sendLivePingRef = useRef(null);

  // Webcam state
  const videoRef = useRef(null);
  const streamRef = useRef(null);
  const [cameraState, setCameraState] = useState('idle'); // idle | ready | denied | unavailable | error
  const [cameraError, setCameraError] = useState('');
  const [checkingIn, setCheckingIn] = useState(false);
  const [enrollingFace, setEnrollingFace] = useState(false);
  const [checkInError, setCheckInError] = useState(null); // { tone, title, message }

  // Geolocation permission status
  const [geoStatus, setGeoStatus] = useState('prompt'); // granted | prompt | denied | unavailable

  // Ping engine & offline queue
  const [queuedPings, setQueuedPings] = useState(() => readPingQueue(employeeCode));
  const [syncingPing, setSyncingPing] = useState(false);
  const [lastPingInfo, setLastPingInfo] = useState(null);

  // Checkout state
  const [confirmCheckoutOpen, setConfirmCheckoutOpen] = useState(false);
  const [checkingOut, setCheckingOut] = useState(false);
  const [checkoutSummary, setCheckoutSummary] = useState(null);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const startCamera = useCallback(async () => {
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraState('unavailable');
      setCameraError('Camera access is not supported in this browser.');
      return;
    }

    stopCamera();
    setCameraError('');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: 480, height: 480, facingMode: 'user' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
      setCameraState('ready');
    } catch (err) {
      if (err.name === 'NotAllowedError' || err.name === 'PermissionDeniedError') {
        setCameraState('denied');
        setCameraError('Camera permission was blocked. Allow camera access in your browser bar and retry.');
      } else if (err.name === 'NotFoundError' || err.name === 'DevicesNotFoundError') {
        setCameraState('unavailable');
        setCameraError('No webcam device was detected on this terminal.');
      } else {
        setCameraState('error');
        setCameraError('The camera is busy or unavailable. Close other apps using it and retry.');
      }
    }
  }, [stopCamera]);

  // Attach MediaStream after <video> mounts when cameraState flips to 'ready'
  useEffect(() => {
    const videoEl = videoRef.current;
    if (cameraState === 'ready' && videoEl && streamRef.current) {
      videoEl.srcObject = streamRef.current;
      videoEl.play?.().catch(() => {});
    }
  }, [cameraState]);

  const checkGeolocationPermission = useCallback(async () => {
    if (!navigator.geolocation) {
      setGeoStatus('unavailable');
      return;
    }
    if (navigator.permissions?.query) {
      try {
        const result = await navigator.permissions.query({ name: 'geolocation' });
        setGeoStatus(result.state);
        result.onchange = () => setGeoStatus(result.state);
        return;
      } catch {
        // Fallback when permissions API rejects geolocation query
      }
    }
    setGeoStatus('prompt');
  }, []);

  const loadDashboardData = useCallback(async () => {
    if (!employeeCode) return;
    setLoading(true);
    setLoadError('');
    setAccessNotice('');

    const now = new Date();
    const year = now.getFullYear();
    const month = now.getMonth() + 1;
    const monthStart = `${year}-${String(month).padStart(2, '0')}-01`;
    const today = toISODate(now);

    try {
      const [
        empRes,
        shiftsRes,
        deptsRes,
        settingsRes,
        recordsRes,
        leavesRes,
      ] = await Promise.allSettled([
        employeeService.getEmployee(employeeCode),
        employeeService.getShifts(),
        employeeService.getDepartments(),
        employeeService.getSettings(),
        attendanceService.getRecords({
          employeeCode,
          startDate: monthStart,
          endDate: today,
          page: 1,
          limit: 100,
        }),
        attendanceService.getLeaves({
          employeeCode,
          startDate: monthStart,
          endDate: `${year}-${String(month).padStart(2, '0')}-${new Date(year, month, 0).getDate()}`,
          page: 1,
          limit: 100,
        }),
      ]);

      const empData = empRes.status === 'fulfilled' ? empRes.value : user;
      setProfile(empData);

      const allShifts = shiftsRes.status === 'fulfilled' ? shiftsRes.value : [];
      const empShiftId = empData?.shiftId || user?.shiftId;
      setShift(
        allShifts.find((s) => s.id === empShiftId) ||
          allShifts.find((s) => s.shiftName === user?.shiftName) ||
          null
      );

      const allDepts = deptsRes.status === 'fulfilled' ? deptsRes.value : [];
      const empDeptCode = empData?.departmentCode || user?.departmentCode;
      setDepartment(allDepts.find((d) => d.departmentCode === empDeptCode) || null);

      if (settingsRes.status === 'fulfilled') {
        setSettings(settingsRes.value);
      }

      const restrictedNotices = [];
      let resolvedRecords = [];
      if (recordsRes.status === 'fulfilled') {
        if (recordsRes.value.restricted) {
          restrictedNotices.push('attendance history');
          try {
            const recent = await attendanceService.getRecentForEmployee(employeeCode);
            const cached = getLocalSessionCache(employeeCode);
            const byId = new Map();
            [...cached, ...recent].forEach((item) => {
              if (item?.sessionId) byId.set(item.sessionId, item);
            });
            resolvedRecords = [...byId.values()];
          } catch {
            resolvedRecords = getLocalSessionCache(employeeCode);
          }
        } else {
          resolvedRecords = recordsRes.value.data;
        }
      }
      setMonthRecords(resolvedRecords);

      let resolvedLeaves = [];
      if (leavesRes.status === 'fulfilled') {
        if (leavesRes.value.restricted) {
          restrictedNotices.push('leave records');
        } else {
          resolvedLeaves = leavesRes.value.data;
        }
      }
      setMonthLeaves(resolvedLeaves);

      if (restrictedNotices.length > 0) {
        setAccessNotice(
          `Backend permission note: ${restrictedNotices.join(' and ')} currently return 403 for employee tokens on the server; displaying available session cache.`
        );
      }

      // Restore today's active IN_PROGRESS session
      let openSession = resolvedRecords.find(
        (r) =>
          (r.attendanceDate === today || toISODate(new Date(r.checkInTime || 0)) === today) &&
          r.status === 'IN_PROGRESS' &&
          !r.checkOutTime
      );

      if (!openSession) {
        try {
          const recent = await attendanceService.getRecentForEmployee(employeeCode);
          openSession =
            recent.find(
              (r) =>
                (r.attendanceDate === today || toISODate(new Date(r.checkInTime || 0)) === today) &&
                r.status === 'IN_PROGRESS' &&
                !r.checkOutTime
            ) || null;
        } catch {
          // Ignore fallback failure
        }
      }

      if (openSession) {
        setActiveSession({
          sessionId: openSession.sessionId,
          checkInTime: openSession.checkInTime,
          source: openSession.source || 'WEB',
          status: 'IN_PROGRESS',
          priorWorkedMinutes: Number(
            openSession.totalRegularMinutes ?? openSession.priorWorkedMinutes ?? 0
          ),
          resumeCount: Number(openSession.resumeCount || 0),
        });
      } else {
        setActiveSession(null);
      }
    } catch (error) {
      setLoadError(parseApiError(error));
    } finally {
      setLoading(false);
    }
  }, [employeeCode, user]);

  useEffect(() => {
    loadDashboardData();
    checkGeolocationPermission();
  }, [loadDashboardData, checkGeolocationPermission]);

  // Start or stop webcam based on activeSession
  useEffect(() => {
    if (!loading && !activeSession) {
      startCamera();
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [loading, activeSession, startCamera, stopCamera]);

  useEffect(() => {
    serverOnlineRef.current = serverOnline;
  }, [serverOnline]);

  // Monitor backend availability while an attendance session is active; pause timer when server stops
  useEffect(() => {
    if (!activeSession?.sessionId || ENV.DEMO_MODE) {
      setServerOnline(true);
      return undefined;
    }

    let cancelled = false;
    const probeHealth = async () => {
      try {
        await api.get('/health', { timeout: 4000 });
        if (cancelled) return;
        const wasOffline = !serverOnlineRef.current;
        if (wasOffline) {
          setServerOnline(true);
          loadDashboardData();
        }
      } catch (err) {
        if (cancelled) return;
        if (!err?.response || err.response.status >= 500) {
          setServerOnline(false);
        }
      }
    };

    probeHealth();
    const id = window.setInterval(probeHealth, 10_000);
    return () => {
      cancelled = true;
      window.clearInterval(id);
    };
  }, [activeSession?.sessionId, loadDashboardData]);

  // Live HH:MM:SS timer (pauses cleanly whenever server is unreachable)
  useEffect(() => {
    if (!activeSession?.checkInTime) {
      setElapsedSeconds(0);
      return undefined;
    }

    const priorSeconds = (Number(activeSession?.priorWorkedMinutes) || 0) * 60;
    const computeElapsed = () => {
      const startMs = new Date(activeSession.checkInTime).getTime();
      if (Number.isNaN(startMs)) return priorSeconds;
      return priorSeconds + Math.max(0, Math.floor((Date.now() - startMs) / 1000));
    };

    if (!serverOnline) {
      return undefined;
    }

    setElapsedSeconds(computeElapsed());
    const id = window.setInterval(() => setElapsedSeconds(computeElapsed()), 1000);
    return () => window.clearInterval(id);
  }, [activeSession?.checkInTime, activeSession?.priorWorkedMinutes, serverOnline]);

  // Countdown warning for BOUNDARY_CASE (5 min) and LEFT_WORK (10 min):
  // - Re-checks location every 60s during BOUNDARY_CASE so returning inside geofence resets the timer promptly
  // - Triggers a live ping at 00:00 so backend resets or auto-checks out immediately when the timer expires
  useEffect(() => {
    const isWebActive =
      activeSession?.status === 'IN_PROGRESS' &&
      String(activeSession?.source || 'WEB').toUpperCase().includes('WEB');

    if (!isWebActive || (workState !== 'BOUNDARY_CASE' && workState !== 'LEFT_WORK')) {
      setStateNoticeSeconds(null);
      graceExpirySentRef.current = false;
      return undefined;
    }

    const totalSec = workState === 'BOUNDARY_CASE' ? 300 : 600;
    const deadlineMs = Date.now() + totalSec * 1000;
    graceExpirySentRef.current = false;
    setStateNoticeSeconds(totalSec);

    const id = window.setInterval(() => {
      const remaining = Math.max(0, Math.ceil((deadlineMs - Date.now()) / 1000));
      setStateNoticeSeconds(remaining);
      if (remaining === 0 && !graceExpirySentRef.current) {
        graceExpirySentRef.current = true;
        sendLivePingRef.current?.();
      }
    }, 1000);

    // During BOUNDARY_CASE, re-probe GPS every 60s so walking back inside geofence resets grace timer fast
    const geoRecheckId =
      workState === 'BOUNDARY_CASE'
        ? window.setInterval(() => {
            sendLivePingRef.current?.();
          }, 60_000)
        : null;

    return () => {
      window.clearInterval(id);
      if (geoRecheckId) window.clearInterval(geoRecheckId);
    };
  }, [workState, activeSession?.status, activeSession?.source, activeSession?.sessionId]);

  const applyAutoCheckoutIfTriggered = useCallback(
    (response) => {
      const summary = response?.data?.autoCheckedOut
        ? response.data
        : response?.autoCheckedOut
          ? response
          : null;
      if (!summary) return false;

      writePingQueue(employeeCode, []);
      setQueuedPings([]);
      saveLocalSessionCache(employeeCode, {
        sessionId: summary.sessionId || activeSession?.sessionId,
        employeeCode,
        attendanceDate: toISODate(),
        checkInTime: activeSession?.checkInTime,
        checkOutTime: summary.checkOutTime,
        totalRegularMinutes: summary.totalRegularMinutes,
        totalOvertimeMinutes: summary.totalOvertimeMinutes,
        source: activeSession?.source || 'WEB',
        status: summary.status,
      });
      setActiveSession(null);
      setWorkState('WORKING');
      setStateNoticeSeconds(null);
      graceExpirySentRef.current = false;
      setCheckoutSummary(summary);
      notify.warning(
        response?.message ||
          (summary.reason === 'OUT_OF_GEOFENCE'
            ? 'Automatically checked out after remaining outside the approved geofence.'
            : summary.reason === 'BOUNDARY_CASE_TIMEOUT'
              ? 'Automatically checked out because BOUNDARY_CASE timeout elapsed.'
              : 'Automatically checked out because LEFT_WORK timeout elapsed.')
      );
      loadDashboardData();
      return true;
    },
    [activeSession?.checkInTime, activeSession?.sessionId, activeSession?.source, employeeCode, loadDashboardData, notify]
  );

  const flushPingQueue = useCallback(
    async (sessionIdToFlush) => {
      const targetSessionId = sessionIdToFlush || activeSession?.sessionId;
      const pending = readPingQueue(employeeCode);
      if (!targetSessionId || pending.length === 0 || !navigator.onLine) return;

      setSyncingPing(true);
      try {
        const chronological = [...pending].sort(
          (a, b) => new Date(a.recordedAt) - new Date(b.recordedAt)
        );
        const res = await attendanceService.recordPing({
          sessionId: targetSessionId,
          pings: chronological.slice(-MAX_QUEUED_PINGS),
        });
        if (applyAutoCheckoutIfTriggered(res)) return;
        writePingQueue(employeeCode, []);
        setQueuedPings([]);
        const insideGeo = res?.insideGeofence === true || res?.data?.insideGeofence === true;
        const graceReset = Boolean(res?.graceTimerReset || res?.data?.graceTimerReset || insideGeo);
        if (graceReset && workState === 'BOUNDARY_CASE') {
          setWorkState('WORKING');
          setStateNoticeSeconds(null);
          graceExpirySentRef.current = false;
        }
        setLastPingInfo({
          time: new Date().toISOString(),
          ok: true,
          note: graceReset
            ? `Flushed ${chronological.length} ping(s) · inside geofence`
            : `Flushed ${chronological.length} buffered ping(s)`,
        });
      } catch (error) {
        setLastPingInfo({
          time: new Date().toISOString(),
          ok: false,
          note: parseApiError(error),
        });
      } finally {
        setSyncingPing(false);
      }
    },
    [activeSession?.sessionId, applyAutoCheckoutIfTriggered, employeeCode, workState]
  );

  const sendLivePing = useCallback(
    async (overrideState) => {
      if (!activeSession?.sessionId) return;
      const effectiveState = overrideState || workState;
      const geo = await getCurrentPositionOptional();
      if (geo.status === 'granted' || geo.status === 'denied') {
        setGeoStatus(geo.status);
      }

      const pingPayload = {
        recordedAt: new Date().toISOString(),
        state: effectiveState,
        ...(geo.lat !== null && geo.lng !== null
          ? { locationLat: geo.lat, locationLng: geo.lng }
          : {}),
      };

      const existingQueue = readPingQueue(employeeCode);
      if (!navigator.onLine) {
        const nextQueue = [...existingQueue, pingPayload].slice(-MAX_QUEUED_PINGS);
        writePingQueue(employeeCode, nextQueue);
        setQueuedPings(nextQueue);
        setLastPingInfo({
          time: pingPayload.recordedAt,
          ok: false,
          note: 'Offline: ping buffered locally',
        });
        return;
      }

      setSyncingPing(true);
      try {
        const batch = [...existingQueue, pingPayload].slice(-MAX_QUEUED_PINGS);
        const res = await attendanceService.recordPing({
          sessionId: activeSession.sessionId,
          pings: batch,
        });
        setServerOnline(true);
        if (applyAutoCheckoutIfTriggered(res)) return;
        writePingQueue(employeeCode, []);
        setQueuedPings([]);
        const geoWarning = Boolean(res?.outOfGeofenceWarning || res?.data?.outOfGeofenceWarning);
        const insideGeofence =
          res?.insideGeofence === true || res?.data?.insideGeofence === true;
        const graceReset = Boolean(
          res?.graceTimerReset ||
            res?.data?.graceTimerReset ||
            (insideGeofence && effectiveState === 'BOUNDARY_CASE')
        );

        if (geoWarning && effectiveState !== 'LEFT_WORK' && workState !== 'BOUNDARY_CASE') {
          setWorkState('BOUNDARY_CASE');
          notify.warning('Outside plant geofence: 5-minute boundary grace timer started.');
        } else if (graceReset) {
          setWorkState('WORKING');
          setStateNoticeSeconds(null);
          graceExpirySentRef.current = false;
          notify.success('Back inside approved location: boundary grace timer reset.');
        }

        setLastPingInfo({
          time: pingPayload.recordedAt,
          ok: !geoWarning,
          note: geoWarning
            ? 'Outside geofence: boundary grace active'
            : graceReset
              ? 'Inside geofence: grace timer reset'
              : batch.length > 1
                ? `Synced ${batch.length} pings`
                : 'Ping synced',
        });
      } catch (error) {
        if (!error?.response || error.response.status >= 500) {
          setServerOnline(false);
        }
        const nextQueue = [...existingQueue, pingPayload].slice(-MAX_QUEUED_PINGS);
        writePingQueue(employeeCode, nextQueue);
        setQueuedPings(nextQueue);
        setLastPingInfo({
          time: pingPayload.recordedAt,
          ok: false,
          note: `Buffered (${parseApiError(error)})`,
        });
      } finally {
        setSyncingPing(false);
      }
    },
    [activeSession?.sessionId, applyAutoCheckoutIfTriggered, employeeCode, notify, workState]
  );

  useEffect(() => {
    sendLivePingRef.current = sendLivePing;
  }, [sendLivePing]);

  // Automatic 5-min ping interval while WEB session is IN_PROGRESS + online flush listener
  useEffect(() => {
    const isWebSession =
      activeSession?.status === 'IN_PROGRESS' &&
      String(activeSession?.source || 'WEB').toUpperCase().includes('WEB');

    if (!isWebSession) return undefined;

    const intervalId = window.setInterval(() => {
      sendLivePing();
    }, PING_INTERVAL_MS);

    const handleOnline = () => {
      flushPingQueue(activeSession.sessionId);
    };

    window.addEventListener('online', handleOnline);
    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener('online', handleOnline);
    };
  }, [activeSession, sendLivePing, flushPingQueue]);

  async function captureCameraBlob() {
    const useDemoSnapshot = ENV.DEMO_MODE && (!videoRef.current || cameraState !== 'ready');
    const canvas = document.createElement('canvas');
    canvas.width = 480;
    canvas.height = 480;
    const ctx = canvas.getContext('2d');
    if (useDemoSnapshot) {
      ctx.fillStyle = '#0F4C5C';
      ctx.fillRect(0, 0, 480, 480);
      ctx.fillStyle = '#FFFFFF';
      ctx.beginPath();
      ctx.arc(240, 200, 64, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.drawImage(videoRef.current, 0, 0, 480, 480);
    }

    const blob = await new Promise((resolve) =>
      canvas.toBlob((result) => resolve(result), 'image/jpeg', 0.85)
    );
    if (!blob) throw new Error('Could not capture camera snapshot.');
    return blob;
  }

  async function handleEnrollFaceOnce() {
    if (enrollingFace || !employeeCode) return;
    const useDemoSnapshot = ENV.DEMO_MODE && (!videoRef.current || cameraState !== 'ready');
    if (!useDemoSnapshot && (!videoRef.current || cameraState !== 'ready')) return;

    setEnrollingFace(true);
    setCheckInError(null);
    try {
      const blob = await captureCameraBlob();
      const formData = new FormData();
      formData.append('image', blob, 'face-enroll.jpg');
      await employeeService.enrollBiometrics(employeeCode, formData);
      setProfile((prev) => ({ ...(prev || {}), hasBiometricData: true }));
      notify.success('Face template enrolled. You can update it anytime from My Profile.');
    } catch (error) {
      setCheckInError({
        tone: 'danger',
        title: 'Face enrollment failed',
        message: parseApiError(error),
      });
    } finally {
      setEnrollingFace(false);
    }
  }

  async function handleCaptureCheckIn() {
    if (checkingIn) return;
    const useDemoSnapshot = ENV.DEMO_MODE && (!videoRef.current || cameraState !== 'ready');
    if (!useDemoSnapshot && (!videoRef.current || cameraState !== 'ready')) return;

    setCheckingIn(true);
    setCheckInError(null);

    try {
      const blob = await captureCameraBlob();
      stopCamera();

      const geo = await getCurrentPositionOptional();
      if (geo.status === 'granted' || geo.status === 'denied') {
        setGeoStatus(geo.status);
      }

      if (
        geo.status === 'denied' &&
        settings?.geofenceLatitude !== null &&
        settings?.geofenceLongitude !== null
      ) {
        setCheckInError({
          tone: 'warning',
          title: 'Location permission required',
          message:
            'Geofence verification is enabled for this plant. Allow browser location access and capture again.',
        });
        setCheckingIn(false);
        startCamera();
        return;
      }

      const formData = new FormData();
      formData.append('image', blob, 'checkin.jpg');
      formData.append('source', 'WEB');
      if (geo.lat !== null && geo.lng !== null) {
        formData.append('locationLat', String(geo.lat));
        formData.append('locationLng', String(geo.lng));
      }

      const result = await attendanceService.verifyFace(formData);
      const priorMins = Number(result.priorWorkedMinutes || 0);
      const session = {
        sessionId: result.sessionId,
        checkInTime: result.checkInTime || new Date().toISOString(),
        source: 'WEB',
        status: result.status || 'IN_PROGRESS',
        attendanceDate: toISODate(),
        employeeCode,
        priorWorkedMinutes: priorMins,
        resumeCount: Number(result.resumeCount || 0),
      };

      saveLocalSessionCache(employeeCode, session);
      setActiveSession(session);
      if (result.resumed) {
        notify.info(
          priorMins > 0
            ? `Attendance resumed. Carrying forward ${formatDuration(priorMins)} worked earlier today.`
            : 'Attendance resumed for today.'
        );
      } else {
        notify.success('Checked in successfully. Shift timer started.');
      }
    } catch (error) {
      const status = error?.response?.status;
      const serverMsg = parseApiError(error);
      if (status === 409) {
        const isHardware = serverMsg.toLowerCase().includes('hardware');
        setCheckInError({
          tone: 'warning',
          title: isHardware ? 'Active hardware session detected' : 'Check-in not allowed',
          message:
            serverMsg ||
            'You are already clocked in at a Biometric Hardware / Windows Hello terminal. Use that terminal to check out.',
        });
      } else if (status === 403) {
        setCheckInError({
          tone: 'danger',
          title: 'Check-in blocked by plant policy',
          message: serverMsg,
        });
      } else {
        setCheckInError({
          tone: 'danger',
          title: 'Check-in could not be completed',
          message: serverMsg,
        });
      }
      startCamera();
    } finally {
      setCheckingIn(false);
    }
  }

  async function handleCheckOut() {
    if (!activeSession?.sessionId || checkingOut) return;
    setCheckingOut(true);
    try {
      const result = await attendanceService.checkOut({
        sessionId: activeSession.sessionId,
      });
      saveLocalSessionCache(employeeCode, {
        sessionId: activeSession.sessionId,
        employeeCode,
        attendanceDate: toISODate(),
        checkInTime: activeSession.checkInTime,
        checkOutTime: result.checkOutTime,
        totalRegularMinutes: result.totalRegularMinutes,
        totalOvertimeMinutes: result.totalOvertimeMinutes,
        source: activeSession.source,
        status: result.status,
      });
      setConfirmCheckoutOpen(false);
      setActiveSession(null);
      setCheckoutSummary(result);
      notify.success('Checked out. Shift hours recorded.');
      loadDashboardData();
    } catch (error) {
      notify.error(parseApiError(error));
    } finally {
      setCheckingOut(false);
    }
  }

  // Monthly KPI calculations
  const kpis = useMemo(() => {
    const now = new Date();
    const salary = calculateSalarySummary({
      employee: profile || user || {},
      shift,
      records: monthRecords,
      leaves: monthLeaves,
      year: now.getFullYear(),
      month: now.getMonth() + 1,
    });

    const weightedPresent = salary.presentDays + salary.halfDays * 0.5;
    const pendingLeaves = monthLeaves.filter(
      (l) => String(l.status || '').toUpperCase() === 'PENDING'
    ).length;
    const approvedLeaves = monthLeaves.filter(
      (l) => String(l.status || 'APPROVED').toUpperCase() === 'APPROVED'
    ).length;

    return {
      weightedPresent,
      totalRegularMinutes: salary.totalRegularMinutes,
      totalOvertimeMinutes: salary.totalOvertimeMinutes,
      pendingLeaves,
      approvedLeaves,
      estimatedSalary: salary.estimatedNetPay,
    };
  }, [profile, user, shift, monthRecords, monthLeaves]);

  const activeStateObj = TRACKING_STATES.find((s) => s.value === workState);
  const isWebActiveSession =
    activeSession &&
    String(activeSession.source || 'WEB').toUpperCase().includes('WEB');

  return (
    <div className="dash-stack">
      <header className="page-header" style={{ marginBottom: 0 }}>
        <div>
          <h1 className="page-header__title">
            Welcome, {profile?.firstName || user?.firstName || user?.name || 'Employee'}
          </h1>
          <p className="page-header__subtitle">
            {formatDate(new Date())} - Manage your live shift punch, location sync, and monthly summary.
          </p>
        </div>
        <div className="page-header__actions">
          <Button variant="secondary" onClick={loadDashboardData} disabled={loading}>
            Refresh Status
          </Button>
        </div>
      </header>

      {loadError && (
        <Banner
          tone="danger"
          title="Could not load dashboard data"
          action={
            <Button variant="secondary" size="sm" onClick={loadDashboardData}>
              Retry
            </Button>
          }
        >
          {loadError}
        </Banner>
      )}

      {accessNotice && <Banner tone="info">{accessNotice}</Banner>}

      {/* ── Zone A: Monthly KPI Strip ───────────────────────── */}
      <section className="kpi-strip" aria-label="Monthly attendance summary">
        <div className="kpi-strip__cell">
          <span className="kpi-strip__label">
            <CheckCircle size={15} aria-hidden="true" /> Present Days
          </span>
          {loading ? (
            <Skeleton height="28px" width="72px" />
          ) : (
            <span className="kpi-strip__value tabular-nums">{kpis.weightedPresent}</span>
          )}
          <span className="kpi-strip__sub">Half-day counts as 0.5</span>
        </div>

        <div className="kpi-strip__cell">
          <span className="kpi-strip__label">
            <Clock size={15} aria-hidden="true" /> Hours Worked
          </span>
          {loading ? (
            <Skeleton height="28px" width="88px" />
          ) : (
            <span className="kpi-strip__value tabular-nums">
              {formatDuration(kpis.totalRegularMinutes)}
            </span>
          )}
          <span className="kpi-strip__sub">Regular shift hours</span>
        </div>

        <div className="kpi-strip__cell">
          <span className="kpi-strip__label">
            <Hourglass size={15} aria-hidden="true" /> Overtime
          </span>
          {loading ? (
            <Skeleton height="28px" width="76px" />
          ) : (
            <span className="kpi-strip__value tabular-nums">
              {formatDuration(kpis.totalOvertimeMinutes)}
            </span>
          )}
          <span className="kpi-strip__sub">Beyond shift OT buffer</span>
        </div>

        <div className="kpi-strip__cell">
          <span className="kpi-strip__label">
            <Compass size={15} aria-hidden="true" /> Leaves
          </span>
          {loading ? (
            <Skeleton height="28px" width="120px" />
          ) : (
            <span className="kpi-strip__value tabular-nums" style={{ fontSize: 'var(--text-lg)' }}>
              {kpis.pendingLeaves} Pending / {kpis.approvedLeaves} Approved
            </span>
          )}
          <span className="kpi-strip__sub">Current month total</span>
        </div>

        <div className="kpi-strip__cell">
          <span className="kpi-strip__label">
            <CurrencyInr size={15} aria-hidden="true" /> Est. Salary
          </span>
          {loading ? (
            <Skeleton height="28px" width="110px" />
          ) : (
            <span className="kpi-strip__value tabular-nums">
              {formatCurrency(kpis.estimatedSalary)}
            </span>
          )}
          <span className="kpi-strip__sub">Pre-tax estimate</span>
        </div>
      </section>

      {/* ── Main Asymmetric Workspace ───────────────────────── */}
      <div className="dash-workspace">
        {/* Left Dominant Panel: Zone C (Check-In) or Zone D (Active Session) */}
        <section className="panel" aria-label="Attendance session controls">
          <div className="panel__header">
            <h2 className="panel__title">
              {activeSession ? 'Active Shift Session' : 'Web Attendance Check-In'}
            </h2>
            {activeSession ? (
              <Badge tone="success" icon={<Clock size={13} />}>
                In Progress
              </Badge>
            ) : (
              <Badge tone="neutral">Ready to Clock In</Badge>
            )}
          </div>

          {loading ? (
            <div className="checkin-body">
              <Skeleton height="220px" />
            </div>
          ) : activeSession ? (
            <div className="session-body">
              <div className="session-hero">
                <div>
                  <div className="session-timer-label">Elapsed Shift Time</div>
                  <div className="session-timer-value mono" aria-live="off">
                    {formatTimer(elapsedSeconds)}
                  </div>
                </div>
                <Button
                  variant="coral"
                  onClick={() => setConfirmCheckoutOpen(true)}
                  disabled={!isWebActiveSession}
                >
                  <SignOut size={18} aria-hidden="true" />
                  Check Out
                </Button>
              </div>

              {!serverOnline && (
                <Banner tone="warning" title="Attendance server disconnected — timer paused">
                  The backend server is stopped or unreachable. The live shift timer is paused and will automatically sync when the server comes back online.
                </Banner>
              )}

              {!isWebActiveSession && (
                <Banner tone="warning" title="Hardware terminal session active">
                  This session started on {formatSourceLabel(activeSession.source)}. Please check out from that terminal.
                </Banner>
              )}

              <div className="session-meta-row">
                <span>
                  {activeSession.priorWorkedMinutes > 0 ? 'Resumed at ' : 'Checked in at '}
                  <strong className="tabular-nums">{formatTime(activeSession.checkInTime)}</strong>
                </span>
                <div style={{ display: 'flex', gap: 'var(--space-2)', alignItems: 'center' }}>
                  {activeSession.priorWorkedMinutes > 0 && (
                    <Badge tone="warning">
                      Prior today: {formatDuration(activeSession.priorWorkedMinutes)}
                    </Badge>
                  )}
                  <Badge tone="info">{formatSourceLabel(activeSession.source)}</Badge>
                </div>
              </div>

              {isWebActiveSession && (
                <>
                  <div className="session-state-box">
                    <span className="ui-field__label">Current Work State</span>
                    <SegmentedControl
                      ariaLabel="Current work state"
                      value={workState}
                      onChange={(next) => {
                        setWorkState(next);
                        sendLivePing(next);
                      }}
                      options={TRACKING_STATES.map((s) => ({
                        value: s.value,
                        label: s.label,
                      }))}
                    />
                    <span className="session-state-hint">{activeStateObj?.hint}</span>
                  </div>

                  {workState === 'BOUNDARY_CASE' && (
                    <Banner tone="warning" title="5-minute boundary grace window">
                      Return inside the approved geofence perimeter within{' '}
                      <span className="mono">{formatTimer(stateNoticeSeconds ?? 300)}</span> to avoid a review flag.
                    </Banner>
                  )}

                  {workState === 'LEFT_WORK' && (
                    <Banner tone="danger" title="10-minute off-site halt warning">
                      Prolonged Left Work state triggers an automatic review after{' '}
                      <span className="mono">{formatTimer(stateNoticeSeconds ?? 600)}</span>. Check out if your shift has ended.
                    </Banner>
                  )}

                  <div className="session-sync-bar">
                    <div className="session-sync-meta">
                      <span>
                        Last ping:{' '}
                        <strong>
                          {lastPingInfo ? `${formatTime(lastPingInfo.time)} (${lastPingInfo.note})` : 'Scheduled every 5m'}
                        </strong>
                      </span>
                      {queuedPings.length > 0 && (
                        <Badge tone="warning">
                          {queuedPings.length} buffered offline
                        </Badge>
                      )}
                    </div>
                    <Button
                      variant="secondary"
                      size="sm"
                      loading={syncingPing}
                      onClick={() => sendLivePing()}
                    >
                      <CloudArrowUp size={16} aria-hidden="true" />
                      Sync Ping Now
                    </Button>
                  </div>
                </>
              )}
            </div>
          ) : (
            <div className="checkin-body">
              {checkInError && (
                <Banner tone={checkInError.tone} title={checkInError.title}>
                  {checkInError.message}
                </Banner>
              )}

              <div className="checkin-stage">
                <div className="camera-frame">
                  {cameraState === 'ready' ? (
                    <>
                      <video
                        ref={videoRef}
                        autoPlay
                        playsInline
                        muted
                        className="camera-frame__video"
                      />
                      <div className="camera-frame__guide" aria-hidden="true" />
                    </>
                  ) : (
                    <div className="camera-frame__fallback">
                      <VideoCameraSlash size={32} aria-hidden="true" />
                      <p>{cameraError || 'Initializing camera preview...'}</p>
                      <Button variant="secondary" size="sm" onClick={startCamera}>
                        Retry Camera
                      </Button>
                    </div>
                  )}
                </div>

                <div className="checkin-instructions">
                  <div>
                    <h3 style={{ fontSize: 'var(--text-base)' }}>Camera &amp; Location Check-In</h3>
                    <p style={{ fontSize: 'var(--text-sm)', marginTop: '4px' }}>
                      Center your face in the frame and verify your current location against plant boundaries.
                    </p>
                  </div>

                  <ul className="checkin-steps">
                    <li>
                      <CheckCircle size={16} color="var(--color-primary)" aria-hidden="true" />
                      <span>Captures a 480x480 snapshot for audit records</span>
                    </li>
                    <li>
                      <MapPin size={16} color="var(--color-primary)" aria-hidden="true" />
                      <span>Reads browser coordinates if plant geofence is active</span>
                    </li>
                    <li>
                      <FloppyDisk size={16} color="var(--color-primary)" aria-hidden="true" />
                      <span>Stops webcam feed immediately after capture</span>
                    </li>
                  </ul>

                  <div className="checkin-actions">
                    {profile && profile.hasBiometricData === false ? (
                      <Button
                        onClick={handleEnrollFaceOnce}
                        loading={enrollingFace}
                        disabled={cameraState !== 'ready' && !ENV.DEMO_MODE}
                      >
                        <Camera size={18} aria-hidden="true" />
                        {enrollingFace ? 'Enrolling Face...' : 'Enroll Face (One-Time)'}
                      </Button>
                    ) : (
                      <Button
                        onClick={handleCaptureCheckIn}
                        loading={checkingIn}
                        disabled={cameraState !== 'ready' && !ENV.DEMO_MODE}
                      >
                        <Camera size={18} aria-hidden="true" />
                        {checkingIn ? 'Checking In...' : 'Capture & Check In'}
                      </Button>
                    )}
                  </div>
                </div>
              </div>
            </div>
          )}
        </section>

        {/* Right Quieter Panel: Zone B (Shift & Eligibility) */}
        <aside className="panel" aria-label="Assigned shift and policy eligibility">
          <div className="panel__header">
            <h2 className="panel__title">Assigned Shift &amp; Eligibility</h2>
          </div>

          {loading ? (
            <div className="shift-panel__body">
              <Skeleton height="180px" />
            </div>
          ) : (
            <div className="shift-panel__body">
              <div className="shift-summary-head">
                <div>
                  <div className="shift-summary-name">
                    {shift?.shiftName || user?.shiftName || 'No Shift Assigned'}
                  </div>
                  <div className="shift-summary-window tabular-nums">
                    {shift
                      ? `${formatTime(shift.startTime)} - ${formatTime(shift.endTime)}`
                      : 'Contact HR for shift assignment'}
                  </div>
                </div>
                {department?.name && <Badge tone="neutral">{department.name}</Badge>}
              </div>

              <div className="shift-kv-grid">
                <div>
                  <div className="shift-kv__label">Scheduled Duration</div>
                  <div className="shift-kv__val tabular-nums">
                    {formatDuration(shift?.scheduledDurationMinutes ?? 480)}
                  </div>
                </div>
                <div>
                  <div className="shift-kv__label">Break Allowance</div>
                  <div className="shift-kv__val tabular-nums">
                    {shift?.breakDurationMinutes ?? 60} mins
                  </div>
                </div>
                <div>
                  <div className="shift-kv__label">Grace Period</div>
                  <div className="shift-kv__val tabular-nums">
                    {shift?.gracePeriodMinutes ?? 15} mins
                  </div>
                </div>
                <div>
                  <div className="shift-kv__label">OT Buffer</div>
                  <div className="shift-kv__val tabular-nums">
                    {shift?.otLimitBufferMinutes ?? 30} mins
                  </div>
                </div>
              </div>

              <div className="eligibility-list">
                <div className="eligibility-item">
                  <div className="eligibility-item__left">
                    <GlobeHemisphereWest size={18} color="var(--color-primary)" aria-hidden="true" />
                    <div>
                      <div className="eligibility-item__title">Global Mobile Policy</div>
                      <div className="eligibility-item__desc">
                        {settings?.mobileAttendanceEnabled
                          ? 'Mobile remote punches allowed system-wide.'
                          : 'System killswitch active: on-site web/hardware required.'}
                      </div>
                    </div>
                  </div>
                  <Badge tone={settings?.mobileAttendanceEnabled ? 'success' : 'warning'}>
                    {settings?.mobileAttendanceEnabled ? 'Enabled' : 'Restricted'}
                  </Badge>
                </div>

                <div className="eligibility-item">
                  <div className="eligibility-item__left">
                    <DeviceMobile size={18} color="var(--color-primary)" aria-hidden="true" />
                    <div>
                      <div className="eligibility-item__title">Department Mobile Toggle</div>
                      <div className="eligibility-item__desc">
                        {department?.isMobileEnabled
                          ? `${department.name} permits mobile punches.`
                          : `${department?.name || 'Your department'} uses fixed terminal/web only.`}
                      </div>
                    </div>
                  </div>
                  <Badge tone={department?.isMobileEnabled ? 'success' : 'neutral'}>
                    {department?.isMobileEnabled ? 'Allowed' : 'Terminal Only'}
                  </Badge>
                </div>

                <div className="eligibility-item">
                  <div className="eligibility-item__left">
                    <MapPin size={18} color="var(--color-primary)" aria-hidden="true" />
                    <div>
                      <div className="eligibility-item__title">Browser Geolocation</div>
                      <div className="eligibility-item__desc">
                        {geoStatus === 'granted'
                          ? 'Location permission granted for geofence checks.'
                          : geoStatus === 'denied'
                          ? 'Blocked in browser settings. Enable to verify geofence.'
                          : geoStatus === 'unavailable'
                          ? 'Geolocation is unsupported in this browser.'
                          : 'Will prompt for coordinates when checking in.'}
                      </div>
                    </div>
                  </div>
                  <Badge
                    tone={
                      geoStatus === 'granted'
                        ? 'success'
                        : geoStatus === 'denied'
                        ? 'danger'
                        : 'warning'
                    }
                  >
                    {geoStatus === 'granted'
                      ? 'Granted'
                      : geoStatus === 'denied'
                      ? 'Denied'
                      : geoStatus === 'unavailable'
                      ? 'Unavailable'
                      : 'Prompt'}
                  </Badge>
                </div>
              </div>
            </div>
          )}
        </aside>
      </div>

      {/* Checkout Confirm Dialog */}
      <ConfirmDialog
        isOpen={confirmCheckoutOpen}
        onClose={() => setConfirmCheckoutOpen(false)}
        onConfirm={handleCheckOut}
        title="End shift and check out?"
        message="This will close your active attendance session and calculate regular and overtime hours."
        confirmLabel="Confirm Check Out"
        variant="danger"
        loading={checkingOut}
      />

      {/* End-of-Shift Summary Modal */}
      <Modal
        isOpen={Boolean(checkoutSummary)}
        onClose={() => setCheckoutSummary(null)}
        title="Shift Completed"
        size="sm"
        footer={
          <Button onClick={() => setCheckoutSummary(null)}>Done</Button>
        }
      >
        {checkoutSummary && (
          <div>
            <Banner tone="success" title="Check-out recorded">
              Your attendance session has been saved.
            </Banner>

            {checkoutSummary.needsHrReview && (
              <div style={{ marginTop: 'var(--space-3)' }}>
                <Banner tone="warning" title="Flagged for HR Review">
                  {checkoutSummary.hrReviewReason ||
                    'Your worked hours are below the required shift duration and have been flagged for HR review.'}
                </Banner>
              </div>
            )}

            <div className="checkout-summary-grid">
              <div className="checkout-summary-item">
                <div className="shift-kv__label">Check-Out Time</div>
                <div className="shift-kv__val tabular-nums">
                  {formatTime(checkoutSummary.checkOutTime)}
                </div>
              </div>
              <div className="checkout-summary-item">
                <div className="shift-kv__label">Final Status</div>
                <div style={{ marginTop: '4px' }}>
                  <Badge
                    tone={
                      ATTENDANCE_STATUS_META[checkoutSummary.status]?.tone || 'neutral'
                    }
                  >
                    {ATTENDANCE_STATUS_META[checkoutSummary.status]?.label ||
                      checkoutSummary.status}
                  </Badge>
                </div>
              </div>
              <div className="checkout-summary-item">
                <div className="shift-kv__label">Regular Duration</div>
                <div className="shift-kv__val tabular-nums">
                  {formatDuration(checkoutSummary.totalRegularMinutes)}
                </div>
              </div>
              <div className="checkout-summary-item">
                <div className="shift-kv__label">Overtime Duration</div>
                <div className="shift-kv__val tabular-nums">
                  {formatDuration(checkoutSummary.totalOvertimeMinutes)}
                </div>
              </div>
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
