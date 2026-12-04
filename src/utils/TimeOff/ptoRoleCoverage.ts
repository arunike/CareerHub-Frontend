// Only the window: the picker's own role objects carry a label and an id this does not need.
export type RoleWindow = {
  startDate?: string | null;
  endDate?: string | null;
};

// Stored days are ISO, so a string compare is the date compare and needs no parsing.
export const roleCoversDay = (role: RoleWindow, day: string) => {
  if (role.startDate && day < role.startDate) return false;
  if (role.endDate && day > role.endDate) return false;
  return true;
};

// The editor writes one set of roles to every day in scope, so a role has to cover all of them.
export const roleCoversEveryDay = (role: RoleWindow, days: string[]) =>
  days.length === 0 || days.every((day) => roleCoversDay(role, day));

const formatDay = (day: string) => {
  const [year, month, date] = day.split('-');
  const name = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][
    Number(month) - 1
  ];
  return name ? `${name} ${Number(date)} ${year}` : day;
};

// Says which end of the job is the problem, so a greyed row explains itself.
export const roleCoverageGap = (role: RoleWindow, days: string[]): string | null => {
  if (roleCoversEveryDay(role, days) || days.length === 0) return null;
  const last = days[days.length - 1];
  const first = days[0];
  if (role.endDate && last > role.endDate) return `left ${formatDay(role.endDate)}`;
  if (role.startDate && first < role.startDate) return `started ${formatDay(role.startDate)}`;
  return 'not held then';
};

// Concurrent jobs both spend a day, so this answers with every role that was running.
export const roleIdsRunningOn = <T extends RoleWindow & { id: number }>(
  roles: T[],
  date: string | null
) => (date ? roles.filter((role) => roleCoversDay(role, date)).map((role) => role.id) : []);
