type ProfileKey = 'admin_name' | 'admin_email';
type Profile = Record<ProfileKey, string>;

export async function saveAdminProfile(
  current: Partial<Profile>,
  draft: Profile,
  write: (key: ProfileKey, value: string) => Promise<{ value: string }>,
) {
  const saved: Partial<Profile> = {};
  for (const key of ['admin_name', 'admin_email'] as const) {
    const value = draft[key].trim();
    if (value === (current[key] ?? '')) continue;
    try {
      saved[key] = (await write(key, value)).value;
    } catch {
      return { saved, failed: key };
    }
  }
  return { saved, failed: null };
}
