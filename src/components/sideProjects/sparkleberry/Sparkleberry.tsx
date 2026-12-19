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
