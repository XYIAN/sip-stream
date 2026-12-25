'use client';

import { changeLook, useLook } from '@/state/look';
import { MOTIONS, THEMES, type Look } from '@/state/look-paint';

const THEME_LABELS: Record<Look['theme'], string> = { auto: 'Auto', light: 'Light', dark: 'Dark' };
const MOTION_LABELS: Record<Look['motion'], string> = { auto: 'Auto', off: 'Off' };

interface SegmentsProps<T extends string> {
  legend: string;
  name: string;
  options: readonly T[];
  labels: Record<T, string>;
  value: T;
  onChange: (value: T) => void;
}

function Segments<T extends string>(props: SegmentsProps<T>) {
  const { legend, name, options, labels, value, onChange } = props;
  return (
    <fieldset className="segments">
      <legend className="segments-legend">{legend}</legend>
      <div className="segments-track">
        {options.map(option => (
          <label key={option} className="segment">
            <input
              type="radio"
              name={name}
              className="sr-only"
              checked={value === option}
              onChange={() => onChange(option)}
            />
            <span>{labels[option]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

export function LookControls() {
  const look = useLook();
  return (
    <div className="look">
      <Segments
        legend="Theme"
        name="theme"
        options={THEMES}
        labels={THEME_LABELS}
        value={look.theme}
        onChange={theme => changeLook({ theme })}
      />
      <Segments
        legend="Motion"
        name="motion"
        options={MOTIONS}
        labels={MOTION_LABELS}
        value={look.motion}
        onChange={motion => changeLook({ motion })}
      />
    </div>
  );
}
