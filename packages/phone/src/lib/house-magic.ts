export const lightPosition = (degrees: number) => Math.round(Math.max(0, Math.min(100, 50 + degrees * 2.5)));

export function destination(width: number, perchY: number, x: number, y: number) {
  return { x: Math.max(44, Math.min(width - 44, x)), y: Math.max(44, Math.min(perchY - 70, y)) };
}

export async function allowTilt() {
  const sensor = window.DeviceOrientationEvent as (typeof DeviceOrientationEvent & {
    requestPermission?: () => Promise<string>
  }) | undefined;
  if (!sensor) return false;
  try { return !sensor.requestPermission || await sensor.requestPermission() === 'granted'; }
  catch { return false; }
}
