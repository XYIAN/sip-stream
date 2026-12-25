import type { Metadata } from 'next';
import { Screen } from '@/components/screen';

export const metadata: Metadata = { title: 'Playing safely' };

export default function SafetyPage() {
  return (
    <Screen title="Playing safely" tools={<></>}>
      <section className="prose">
        <h2 className="legend">Get help now if someone</h2>
        <ul>
          <li>cannot be woken up</li>
          <li>is breathing slowly or unevenly</li>
          <li>has cold, clammy, pale or bluish skin</li>
          <li>is confused, having a seizure, or being sick while barely awake</li>
        </ul>
        <p>
          <strong>
            Call your local emergency number (112 in the EU, 911 in the US, 999 in the UK).
          </strong>{' '}
          These can be signs of alcohol poisoning. Do not wait for every sign. Stay with them, keep
          them on their side, and do not leave them to sleep it off.
        </p>
      </section>
      <section className="prose">
        <h2 className="legend">Before you play</h2>
        <ul>
          <li>Eat something first, and keep water on the table.</li>
          <li>Sort out how everyone gets home. Nobody who has been drinking drives.</li>
          <li>
            Skip alcohol if you are pregnant, driving, under age, or taking medicine that does not
            mix with it.
          </li>
        </ul>
      </section>
      <section className="prose">
        <h2 className="legend">While you play</h2>
        <ul>
          <li>A sip is a small sip, of anything you like. Water counts.</li>
          <li>Passing is always allowed. Nobody has to give a reason.</li>
          <li>Tap a name to play on without sips, or go alcohol-free from the menu.</li>
          <li>
            SipStream caps what anyone can owe and suggests water and stopping as sips add up.
          </li>
        </ul>
      </section>
    </Screen>
  );
}
