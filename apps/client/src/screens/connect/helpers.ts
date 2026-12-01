import { INVITE_CODE_REGEX } from '@sharkord/shared';

const parseInvite = (input: string, serverOrigin: string) => {
  const value = input.trim();
  if (!value) return undefined;

  if (INVITE_CODE_REGEX.test(value)) return value;

  const url = new URL(value);

  if (
    url.origin !== serverOrigin ||
    url.username ||
    url.password ||
    url.pathname !== '/'
  ) {
    throw new Error('Invite URL is outside the configured server');
  }

  const invite = url.searchParams.get('invite');
  if (!invite || !INVITE_CODE_REGEX.test(invite)) {
    throw new Error('Invite URL has no valid code');
  }

  return invite;
};

export { parseInvite };
