import React from "react";
import "./Sparkleberry.css";

const gamePath = "/sideProjects/sparkleberry/play.html";

const Sparkleberry: React.FC = () => (
  <section className="sparkleberry-project" aria-labelledby="sparkleberry-title">
    <header className="sparkleberry-project__heading">
      <div>
        <h1 id="sparkleberry-title">Sparkleberry Kingdom</h1>
        <p>A storybook adventure game. Explore the kingdom at your own pace.</p>
      </div>
      <a className="sparkleberry-project__launch" href={gamePath}>
        Open full-page game
      </a>
    </header>
    <aside className="sparkleberry-project__notice" aria-label="Development status">
      <strong>Work in progress</strong>
      <span>More adventures are still being made.</span>
    </aside>
    <section className="sparkleberry-project__about" aria-labelledby="sparkleberry-about-title">
      <h2 id="sparkleberry-about-title">About the game</h2>
      <p>
        Sparkleberry started as bedtime stories about Princess Blakely. They
        grew into <em>The Sparkle Berry Princesses</em>, with Blakely, Chloe,
        and Adalyn turning things like baking cookies and playing basketball
        into funny little royal adventures.
      </p>
      <p>
        The game lets you explore that world at your own pace. Wander through
        the castle, unlock the woods and storybook Brownsburg, or pick a
        character and see what trouble the kingdom has got into today.
      </p>
      <p className="sparkleberry-project__save-note">
        Your progress follows you between this page and the full-page game
        in the same browser. To move a save from the original game or another
        device, open <strong>Saved progress</strong> in the game.
      </p>
    </section>
    <iframe
      className="sparkleberry-project__game"
      src={gamePath}
      title="Play Sparkleberry Kingdom"
      allow="fullscreen"
      allowFullScreen
      referrerPolicy="no-referrer"
    />
  </section>
);

export default Sparkleberry;
