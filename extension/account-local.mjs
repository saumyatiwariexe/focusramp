export function userStorageKey(userId) {
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(userId || '')) throw new Error('Sign in to use FocusRamp.');
  return `user:${userId.toLowerCase()}`;
}
