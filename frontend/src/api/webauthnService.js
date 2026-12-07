import axios from 'axios';
import { ENV } from '@config/env';
import api from './axiosInstance';

const publicApi = axios.create({
  baseURL: ENV.API_BASE_URL,
  timeout: 15_000,
  headers: {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  },
});

const unwrapData = (response) => response.data?.data ?? response.data;

const webauthnService = {
  getAuthenticationOptions: async () => {
    const response = await publicApi.post('/webauthn/authentication/options');
    return unwrapData(response);
  },

  verifyAuthentication: async (payload) => {
    const response = await publicApi.post('/webauthn/authentication/verify', payload);
    return unwrapData(response);
  },

  getEnrollments: async () => {
    const response = await api.get('/webauthn/enrollments');
    return unwrapData(response);
  },

  getRegistrationOptions: async (employeeCode) => {
    const response = await api.post('/webauthn/registration/options', { employeeCode });
    return unwrapData(response);
  },

  verifyRegistration: async (payload) => {
    const response = await api.post('/webauthn/registration/verify', payload);
    return unwrapData(response);
  },
};

export default webauthnService;
