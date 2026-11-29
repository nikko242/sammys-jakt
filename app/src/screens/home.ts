import { characterImage } from '../content/characters';
import { TREASURES } from '../content/themes';
import { deleteHunt, loadHunts } from '../storage';
import { actionOf, esc } from '../util';
import type { Nav } from './nav';

export function homeScreen(root: HTMLElement, nav: Nav): void {
  const hunts = loadHunts();
  const items = hunts
    .map((h) => {
      const date = new Date(h.createdAt).toLocaleDateString('sv-SE', { day: 'numeric', month: 'short' });
      return `
        <li>
          <span class="list-icon">${TREASURES[h.treasure.kind].icon}</span>
          <div class="list-text">
            <strong>${esc(h.title)}</strong>
            <span>${h.stations.length} stationer · ${date}</span>
          </div>
          <button class="ok" data-act="play" data-id="${h.id}">Spela</button>
          <button class="icon-btn" data-act="delete" data-id="${h.id}" aria-label="Ta bort">✕</button>
        </li>`;
    })
    .join('');

  root.innerHTML = `
    <section class="screen center">
      <img class="sammy-big bob" src="${characterImage('sammy', 'sit')}" alt="Sammy" />
      <h1>Sammys jakt</h1>
      <button class="big" data-act="new">+ Ny jakt</button>
      <h2>Sparade jakter</h2>
      <ul class="list">${items || '<li class="empty">Inga jakter än. Skapa en!</li>'}</ul>
    </section>`;

  root.onclick = async (e) => {
    const act = actionOf(e);
    const id = (e.target as Element).closest<HTMLElement>('[data-id]')?.dataset.id;
    if (act === 'new') nav.create();
    if (act === 'play' && id) {
      const hunt = hunts.find((h) => h.id === id);
      if (hunt) nav.play(hunt);
    }
    if (act === 'delete' && id && confirm('Ta bort jakten?')) {
      await deleteHunt(id);
      homeScreen(root, nav);
    }
  };
}
