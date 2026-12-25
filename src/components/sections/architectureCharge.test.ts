import { describe, expect, it } from 'vitest';
import { NAMES, OUTLINES, type PartId } from '../../data/architecture';
import { isPart, timeCharge, traceWires, type Wire } from './architectureCharge';

const wires: Wire[] = traceWires();

describe('timeCharge', () => {
  const { arrival, times, duration } = timeCharge(wires);

  it('reaches every part of the architecture', () => {
    expect((Object.keys(OUTLINES) as PartId[]).filter((id) => !arrival.has(id))).toEqual([]);
    expect(times.size).toBe(wires.length);
  });

  it('goes through a topic only after a cable has brought it to where the topic starts', () => {
    for (const wire of wires.filter(({ inside }) => inside)) {
      const feed = wires.find(({ to, inside, points }) => !inside && to === wire.from && String(points?.at(-1)) === String(wire.points?.[0]));
      expect(times.get(wire)!.start).toBeGreaterThan(times.get(feed!)!.end);
    }
  });

  it('ends the wave after the last part, within the time the Terraform step shows it', () => {
    expect(duration).toBeGreaterThan(Math.max(...arrival.values()));
    expect(Math.max(...arrival.values())).toBeLessThan(4);
  });

  it('leaves out what nothing leads to', () => {
    expect(timeCharge([...wires, { from: 'nowhere', to: 'alb', length: 10, speed: 1 }]).times.size).toBe(wires.length);
  });
});

describe('the architecture', () => {
  it('names every part but AWS and Datadog, which have their own names in the picture', () => {
    const named = new Set(NAMES.flatMap(({ parts }) => parts));
    expect(Object.keys(OUTLINES).filter((id) => isPart(id) && !named.has(id)).sort()).toEqual(['aws', 'datadog']);
  });
});
