import type { RabbitPoses } from './rabbit';

const isRabbitPoses = (value: unknown): value is RabbitPoses =>
  typeof value === 'object' &&
  value !== null &&
  'poses' in value &&
  'ties' in value;

export const loadPoses = async (url: string): Promise<RabbitPoses> => {
  const response = await fetch(url);
  if (!response.ok) throw new Error(`${url}: ${response.status}`);
  const poses: unknown = await response.json();
  if (!isRabbitPoses(poses)) throw new Error(`${url} has no poses.`);
  return poses;
};
