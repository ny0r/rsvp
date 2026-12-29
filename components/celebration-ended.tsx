import { GemGarden } from "@/components/gem-garden";
import { GemLogo } from "@/components/gem-logo";

// The only page shown after the countdown reaches zero.
export function CelebrationEnded({ name }: { name: string }) {
  return (
    <main className="site-shell ended-shell">
      <GemGarden />
      <article className="ended-card" aria-labelledby="ended-heading">
        <GemLogo className="brand-gem ended-gem" />
        <p className="eyebrow">{name}’s Birthday</p>
        <h1 id="ended-heading">The celebration has ended</h1>
        <p className="ended-lead">And just like that, another beautiful chapter comes to a close. ♡</p>
        <p>The candles have been blown out, the wishes have been made, the laughter has filled the room, and the birthday celebration has officially come to an end.</p>
        <p>What began as a day to celebrate another year of life became an opportunity to create meaningful memories, share moments with wonderful people, and feel reminded of how special it is to be surrounded by love.</p>
        <p>To everyone who took the time to celebrate, send a birthday greeting, share a thoughtful message, or simply be part of this special occasion — thank you from the bottom of my heart. Your presence, kindness, and warm wishes made this celebration even more memorable. Every little gesture meant more than words could express.</p>
        <p>Although the countdown has reached zero and the celebration is now over, the happiness from this day doesn’t have to end here. The photographs, conversations, laughter, and memories will remain long after the decorations have been taken down and the last candle has gone out.</p>
        <p>Another year older, another year wiser, and another collection of memories to look back on with a grateful heart.</p>
        <p>Thank you for being part of {name}’s special day.</p>
        <p>Here’s to more beautiful moments, unexpected adventures, genuine connections, and all the wonderful things still waiting to come.</p>
        <p className="ended-sign">With love and gratitude,<span>{name} ♡</span></p>
        <p className="ended-last">The birthday may be over, but the memories will last forever.</p>
      </article>
    </main>
  );
}
