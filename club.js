const regionUrl = 'https://ftc-events.firstinspires.org/2026/region/RO';
const meetUrl = 'https://natieprineducatie.ro/meets/';
const programmeChannel = 'https://www.youtube.com/@NatieprinEducatie';
const nationalKickoff = 'https://www.youtube.com/watch?v=NAgFfjUrElk';

const seasonEvents = [
  { date: '2026-12-13', title: 'Meetmas is coming!', town: ['Pitești', 'Pitești'], code: 'ROB2M2' },
  { date: '2026-12-19', title: 'CODEHIVE', town: ['București', 'Bucharest'], code: 'ROB2M5' },
  { date: '2026-12-19', title: 'DynaMeet', town: ['Galați', 'Galați'], code: 'ROBRM1' }
];

const journal = [
  {
    category: ['Antrenamente', 'Practice'],
    title: ['Exercițiu de pilotaj în pătrat', 'A square driving drill'],
    body: ['Marchează pe podea patru colțuri și orientează robotul spre același perete pe tot traseul. Alternează mersul înainte cu deplasarea laterală. După un tur, măsoară distanța dintre poziția de start și cea de sosire. Repetă la o viteză mai mică și compară abaterile.', 'Mark four corners on the floor. Keep the robot facing the same wall while you drive the square, alternating forward motion and strafing. Measure how far the robot finishes from its starting point. Try again at a lower speed and compare the two distances.']
  },
  {
    category: ['Proiecte', 'Projects'],
    title: ['Cum se mișcă modelul 3D', 'How the 3D model moves'],
    body: ['Pornește mecanismele și urmărește șinele elevatorului. În vederea descompusă poți vedea unde se prinde elevatorul de șasiu și cât de aproape trec cablurile de piesele mobile.', 'Run the mechanisms and follow the lift rails. Switch to the exploded view to see how the lift meets the chassis and where the cables pass beside moving parts.'],
    link: ['Explorează modelul', 'Explore the model'], href: '#top'
  },
  {
    category: ['Outreach', 'Outreach'],
    title: ['Idee de atelier pentru o clasă', 'A classroom workshop idea'],
    body: ['Pe coli de hârtie, elevii desenează un traseu între două obstacole. În perechi, un elev dă instrucțiuni de mișcare, iar celălalt le urmează cu un robot de carton. La final, schimbă rolurile și încearcă să reducă numărul de instrucțiuni.', 'Ask students to draw a route between two obstacles on paper. In pairs, one student gives movement instructions and the other follows them using a cardboard robot. Swap roles and try to complete the route with fewer instructions.']
  },
  {
    category: ['Noutăți', 'News'],
    title: ['Lansarea sezonului BIOBUZZ', 'The BIOBUZZ season kickoff'],
    body: ['Nație Prin Educație a prezentat tema sezonului 2026–2027 la lansarea FTC România. Înregistrarea evenimentului este disponibilă pe canalul organizatorului.', 'Nație Prin Educație introduced the 2026–2027 game at the Romanian FTC season kickoff. Watch the event recording on the organiser’s channel.'],
    link: ['Vezi înregistrarea', 'Watch the kickoff'], href: nationalKickoff
  }
];

const copy = {
  seasonTitle: ['Sezonul FTC', 'FTC season'],
  calendar: ['Calendarul competițiilor din România', 'Competition calendar in Romania'],
  calendarIntro: ['Decembrie 2026', 'December 2026'],
  calendarLink: ['Calendarul FTC România', 'FTC Romania calendar'],
  results: ['Rezultate', 'Results'],
  resultsIntro: ['Meciuri și clasamente din România.', 'Matches and rankings in Romania.'],
  resultsLink: ['Rezultate oficiale FIRST', 'Official FIRST results'],
  journalTitle: ['Jurnal de echipă', 'Team journal'],
  partnersTitle: ['Sponsorizări', 'Sponsorships'],
  partnersIntro: ['Ne poți susține cu piese pentru robot, acces la un atelier, mentorat sau transport la competiții.', 'You can support us with robot parts, workshop access, mentoring or travel to competitions.'],
  formTitle: ['Propune o colaborare', 'Propose a partnership'],
  organisation: ['Nume sau organizație', 'Name or organisation'],
  contact: ['Adresa ta de e-mail', 'Your email address'],
  offer: ['Mesaj', 'Message'],
  example: ['Cum ai vrea să susții echipa?', 'How would you like to support the team?'],
  sending: ['Se trimite…','Sending…'],
  accepted: ['FormSubmit a acceptat mesajul. Mulțumim!', 'FormSubmit accepted your message. Thank you!'],
  unavailable: ['Nu am putut confirma trimiterea. Poți folosi linkul de mai jos pentru a trimite mesajul prin e-mail.', 'We could not confirm submission. Use the link below to send your message by email.'],
  send: ['Trimite propunerea', 'Send proposal'],
  direct: ['Trimite din aplicația de e-mail', 'Send using your email app'],
  privacy: ['Mesajul și datele de contact sunt transmise prin', 'Your message and contact details are sent via'],
  contactTitle: ['Contactează-ne', 'Contact us'],
  teamSocial: ['Echipa pe Instagram', 'Team members on Instagram'],
  youtube: ['FTC România pe YouTube', 'FTC Romania on YouTube']
};
const inbox = 'nexusnova672@gmail.com';
const subject = 'NovaNexus Lipova | Propunere de sponsorizare';
const icons = {
  mail:'<rect x="2" y="4" width="20" height="16" rx="4"/><path d="m3 6 9 7 9-7"/>',
  social:'<rect x="3" y="3" width="18" height="18" rx="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r=".6"/>',
  video:'<rect x="2" y="5" width="20" height="14" rx="4"/><path d="m10 9 5 3-5 3Z"/>'
};
function contactCard(type, href, label) {
  return `<a class="contact-card glass" href="${href}" ${type==='video'?'target="_blank" rel="noopener noreferrer"':''}>
    <svg viewBox="0 0 24 24" aria-hidden="true">${icons[type]}</svg>
    <span>${label}</span><i aria-hidden="true">↗</i></a>`;
}

const root = document.getElementById('club-sections');
const languageIndex = () => document.documentElement.lang.startsWith('en') ? 1 : 0;
const tr = key => copy[key][languageIndex()];

// All link labels and targets originate in the local editorial content above.
function link(href, title, className = 'club-link') {
  const external = href.startsWith('https://') ? ' target="_blank" rel="noopener noreferrer"' : '';
  return `<a class="${className}" href="${href}"${external}>${title}</a>`;
}

function renderEvents() {
  const lang = languageIndex();
  const formatter = new Intl.DateTimeFormat(lang ? 'en-GB' : 'ro-RO', {day: 'numeric', month: 'short', timeZone: 'UTC'});
  return seasonEvents.map(event => {
    const date = formatter.format(new Date(event.date));
    return `<li><a href="https://ftc-events.firstinspires.org/2026/${event.code}" target="_blank" rel="noopener noreferrer">
      <time datetime="${event.date}">${date}</time><strong>${event.title}</strong>
      <span class="club-town">${event.town[lang]}</span></a></li>`;
  }).join('');
}

function renderJournal(openEntries) {
  const lang = languageIndex();
  return journal.map((entry, i) => `<details class="club-entry" ${openEntries.includes(i) ? 'open' : ''}>
    <summary><span class="club-category">${entry.category[lang]}</span><h3>${entry.title[lang]}</h3>
      <span class="club-open-mark" aria-hidden="true">+</span></summary>
    <div class="club-entry-text"><p>${entry.body[lang]}</p>${entry.href ? link(entry.href, entry.link[lang]) : ''}</div></details>`).join('');
}

let delivery = '';
function showDelivery() {
  const form = root.querySelector('form');
  const pending = delivery === 'sending';
  form.querySelector('button').disabled = pending;
  for (const field of form.querySelectorAll('[required]')) field.readOnly = pending;
  const notice = form.querySelector('[role=status]');
  notice.hidden = !delivery;
  notice.textContent = delivery ? tr(delivery) : '';
}

function render() {
  const form = root.querySelector('form');
  const values = form ? new FormData(form) : null;

  const openEntries = [...root.querySelectorAll('.club-entry')].flatMap((item, index) => item.open ? [index] : []);
  root.innerHTML = `<section id="sezon" class="club-section club-season" aria-labelledby="club-season-title">
    <div class="club-wrap"><h2 id="club-season-title">${tr('seasonTitle')}</h2>
    <div class="club-season-grid"><div><h3>${tr('calendar')}</h3><p>${tr('calendarIntro')}</p>
      <ul class="club-events">${renderEvents()}</ul>${link(meetUrl, tr('calendarLink'))}</div>
    <aside class="club-results"><h3>${tr('results')}</h3><p>${tr('resultsIntro')}</p>${link(regionUrl, tr('resultsLink'))}</aside></div></div></section>
    <section id="jurnal" class="club-section club-journal" aria-labelledby="club-journal-title">
    <div class="club-wrap"><h2 id="club-journal-title">${tr('journalTitle')}</h2>${renderJournal(openEntries)}</div></section>
    <section id="contact" class="club-section club-contact" aria-labelledby="club-contact-title">
      <div class="club-wrap club-partner-grid">
        <div class="contact-info">
          <h2 id="club-contact-title">${tr('contactTitle')}</h2>
          <div class="club-contact-links">
            ${contactCard('mail','mailto:'+inbox,inbox)}
            ${contactCard('social','?pagina=echipa',tr('teamSocial'))}
            ${contactCard('video',programmeChannel,tr('youtube'))}
          </div>
        </div>
        <div id="parteneri" class="club-compose glass">
          <div class="eyebrow">${tr('partnersTitle')}</div>
          <h3>${tr('formTitle')}</h3>
          <p>${tr('partnersIntro')}</p>
          <form id="club-proposal" action="https://formsubmit.co/${inbox}" method="post">
            <input type="hidden" name="_subject" value="${subject}">
            <input type="text" name="_honey" hidden tabindex="-1" autocomplete="off">
            <label>${tr('organisation')}<input name="name" autocomplete="name" maxlength="120" required></label>
            <label>${tr('contact')}<input name="email" type="email" autocomplete="email" maxlength="180" required></label>
            <label>${tr('offer')}<textarea name="message" rows="4" maxlength="2000" placeholder="${tr('example')}" required></textarea></label>
            <small>${tr('privacy')} <a href="https://formsubmit.co/privacy.pdf" target="_blank" rel="noopener noreferrer">FormSubmit</a>.</small>
            <button type="submit">${tr('send')} <span aria-hidden="true">↗</span></button>
            <small role="status" hidden></small>
            <a class="direct-mail" href="mailto:${inbox}">${tr('direct')}</a>
          </form>
        </div>
      </div>
    </section>`;
  const next = root.querySelector('form');
  if (values) for (const field of next.querySelectorAll('[required]')) {
    field.value = values.get(field.name) || '';
  }
  updateMail(next);
  showDelivery();
}

function updateMail(form) {
  const values = new FormData(form);
  const body = ['message','name','email'].map(key=>values.get(key).trim()).filter(Boolean).join('\r\n\r\n');
  form.querySelector('.direct-mail').href = 'mailto:'+inbox+'?subject='+encodeURIComponent(subject)+'&body='+encodeURIComponent(body);
}

if (root) {
  render();
  document.addEventListener('site:language', render);
  root.addEventListener('input',event=>{
    if (event.target.form) {
      if (delivery && delivery !== 'sending') {
        delivery = '';
        showDelivery();
      }
      updateMail(event.target.form);
    }
  });
  root.addEventListener('submit',async event=>{
    event.preventDefault();
    if (delivery === 'sending') return;
    const form = event.target;
    for (const field of form.querySelectorAll('[required]')) field.value = field.value.trim();
    if (!form.reportValidity() || form.elements._honey.value) return;
    updateMail(form);
    const data = new FormData(form);
    delivery = 'sending';
    showDelivery();
    const controller = new AbortController();
    const timeout = setTimeout(()=>controller.abort(), 20000);
    try {
      const response = await fetch('https://formsubmit.co/ajax/'+inbox, {
        method:'POST', headers:{Accept:'application/json'}, body:data, signal:controller.signal
      });
      const result = await response.json();
      const ok = response.ok && String(result.success)==='true' && !/activat|confirm your email/i.test(result.message || '');
      delivery = ok ? 'accepted' : 'unavailable';
      if (ok) {
        const current = root.querySelector('form');
        current.reset();
        updateMail(current);
      }
    } catch {
      delivery = 'unavailable';
    } finally {
      clearTimeout(timeout);
      showDelivery();
    }
  });
  root.addEventListener('pointermove',event=>{
    const glass = event.target.closest('.glass');
    if (!glass || document.documentElement.dataset.motion==='paused') return;
    const box = glass.getBoundingClientRect();
    glass.style.setProperty('--glow-x',event.clientX-box.left+'px');
    glass.style.setProperty('--glow-y',event.clientY-box.top+'px');
  });
}
