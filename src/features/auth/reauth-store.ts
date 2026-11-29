import { create } from 'zustand';

type ReauthState = { required: boolean };

export const useReauth = create<ReauthState>()(() => ({ required: false }));

export const markReauthRequired = (): void => useReauth.setState({ required: true });

export const clearReauthRequired = (): void => useReauth.setState({ required: false });

export const isReauthRequired = (): boolean => useReauth.getState().required;
