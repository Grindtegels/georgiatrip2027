/* FX kit for Georgia Trip 2027. Plain script, no dependencies: window.FX */
(function () {
	'use strict';

	const calm = matchMedia('(prefers-reduced-motion: reduce)');
	const mouse = matchMedia('(hover: hover) and (pointer: fine)');
	const clamp = (n, lo, hi) => Math.min(hi, Math.max(lo, n));
	const nl = new Intl.NumberFormat('nl-NL', { maximumFractionDigits: 0 });
	const make = (tag, cls) => Object.assign(document.createElement(tag), { className: cls });
	const attr = (el, list) => { for (const k in list) el.setAttribute(k, list[k]); };

	// Interface texts; change them before calling anything.
	const labels = {
		close: 'Sluiten', prev: 'Vorige foto', next: 'Volgende foto', gallery: 'Fotogalerij',
		source: 'Bron', photo: 'Foto', elevation: 'Hoogteprofiel van de route',
	};

	const CROSS = 'M7.6 1.3Q12 .5 16.4 1.3 14 5.6 13.9 10.1 18.4 10 22.7 7.6 23.5 12 22.7 16.4 18.4 14 13.9 13.9 ' +
		'14 18.4 16.4 22.7 12 23.5 7.6 22.7 10 18.4 10.1 13.9 5.6 14 1.3 16.4 .5 12 1.3 7.6 5.6 10 10.1 10.1 10 5.6 7.6 1.3Z';
	const cross = () =>
		`<svg class="fx-cross" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="${CROSS}"/></svg>`;

	/* Scroll work, at most once per frame */
	function onScroll(job) {
		let queued = 0;
		const queue = () => {
			queued = queued || requestAnimationFrame(() => { queued = 0; job(); });
		};
		addEventListener('scroll', queue, { passive: true });
		new ResizeObserver(queue).observe(document.documentElement);
		addEventListener('resize', queue);
		job();
	}

	/* Tween: a new one on the same element replaces the old */
	const tweens = new WeakMap();
	function tween(el, ms, step) {
		let frame, start;
		const stop = () => { cancelAnimationFrame(frame); clearTimeout(guard); };
		const finish = () => { stop(); step(1); };
		// Frames stall in hidden tabs; the timer still delivers the final state.
		const guard = setTimeout(finish, ms + 400);
		if (tweens.has(el)) tweens.get(el)();
		tweens.set(el, stop);
		if (calm.matches) return finish();
		frame = requestAnimationFrame(function tick(now) {
			start = start || now;
			if (now - start >= ms) return finish();
			frame = requestAnimationFrame(tick);
			step((now - start) / ms);
		});
	}

	/* Marquee */
	const marquees = new WeakMap();
	function marquee(el) {
		if (marquees.has(el)) return marquees.get(el);
		const speed = +el.dataset.speed || 60; // px per second, negative runs to the right
		const track = make('span', 'fx-mq-track');
		const group = make('span', 'fx-mq-group');
		group.append(...el.childNodes);
		track.append(group);
		el.append(track);
		el.classList.add('fx-marquee');
		let width = 0, x = 0, boost = 0, last, lastY, frame = 0, seen = true, paused = false;

		function measure() {
			width = group.getBoundingClientRect().width;
			while (width && track.children.length < Math.min(40, el.clientWidth / width + 1)) {
				const copy = group.cloneNode(true);
				attr(copy, { 'aria-hidden': true });
				copy.inert = true;
				track.append(copy);
			}
		}
		function tick(now) {
			const dt = clamp(now - last, 1, 50) / 1000;
			const pull = Math.min(3, Math.abs(scrollY - lastY) / dt / 700);
			last = now;
			lastY = scrollY;
			boost += (pull - boost) * dt * 6;
			x += speed * (1 + boost) * dt;
			if (width) track.style.transform = `translate3d(${-(((x % width) + width) % width)}px,0,0)`;
			frame = requestAnimationFrame(tick);
		}
		function sync() {
			cancelAnimationFrame(frame);
			last = performance.now();
			lastY = scrollY;
			if (seen && !paused && !calm.matches) frame = requestAnimationFrame(tick);
		}
		const sizes = new ResizeObserver(measure);
		sizes.observe(el);
		sizes.observe(group);
		new IntersectionObserver((e) => { seen = e.pop().isIntersecting; sync(); }).observe(el);
		calm.addEventListener('change', sync);
		measure();
		const control = { pause() { paused = true; sync(); }, play() { paused = false; sync(); } };
		marquees.set(el, control);
		return control;
	}

	/* Split-flap */
	const reels = [[48, 10], [65, 26], [97, 26], [0x10d0, 33]]; // 0-9, A-Z, a-z, Georgian
	const boards = new WeakMap();

	// A cell passes two neighbours on the same reel before it lands on its target.
	function route(from, to) {
		const code = to.codePointAt(0);
		const reel = reels.find(([first, n]) => code >= first && code < first + n);
		if (!reel || from === to) return [from, to];
		const back = (k) => String.fromCodePoint(reel[0] + (code - reel[0] - k + reel[1]) % reel[1]);
		return [from, back(2), back(1), to];
	}
	// Halves in order: next glyph top, current glyph bottom, falling front, landing back.
	function paint(cell, cur, next, f) {
		[next, cur, cur, next].forEach((ch, i) => { cell.children[i].firstChild.textContent = ch; });
		const [, , front, back] = cell.children;
		front.style.opacity = +(f < .5);
		back.style.opacity = +(f >= .5 && f < 1);
		front.style.transform = `perspective(5em) rotateX(${-180 * Math.min(f, .5)}deg)`;
		back.style.transform = `perspective(5em) rotateX(${180 - 180 * Math.max(f, .5)}deg)`;
		cell.dataset.now = f < .5 ? cur : next;
	}
	function flap(el, text) {
		text = String(text);
		const chars = Array.from(text);
		const atEnd = el.dataset.align === 'end';
		let cells = boards.get(el);
		const old = cells ? cells.map((c) => c.dataset.now) : Array.from(el.textContent.trim());
		// The board never loses cells, so it only widens when a longer text arrives.
		const size = Math.max(chars.length, old.length, +el.dataset.cells || 0);
		const fit = (list) => {
			const blanks = Array(size - list.length).fill(' ');
			return atEnd ? blanks.concat(list) : list.concat(blanks);
		};
		if (!cells || cells.length < size) {
			cells = fit(old).map((ch) => {
				const cell = make('span', 'fx-cell');
				cell.innerHTML = '<i><b></b></i>'.repeat(4);
				attr(cell, { 'aria-hidden': true });
				paint(cell, ch, ch, 1);
				return cell;
			});
			el.replaceChildren(...cells);
			el.classList.add('fx-flap');
			boards.set(el, cells);
		}
		if (/^(SPAN|DIV|P|B|STRONG)$/.test(el.tagName)) attr(el, { role: 'img' });
		attr(el, { 'aria-label': text });

		const paths = fit(chars).map((to, i) => route(cells[i].dataset.now, to));
		const stagger = Math.min(28, 200 / size);
		tween(el, 600, (p) => paths.forEach((path, i) => {
			const at = Math.max(0, (p * 600 - i * stagger) / 130);
			const k = Math.floor(at);
			const to = path[path.length - 1];
			if (p < 1 && k < path.length - 1 && path[0] !== to) paint(cells[i], path[k], path[k + 1], at - k);
			else paint(cells[i], to, to, 1);
		}));
	}

	/* Number tween */
	const counted = new WeakMap();
	function count(el, to, fmt = (n) => nl.format(n)) {
		const from = counted.has(el) ? counted.get(el) : +el.dataset.from || 0;
		const before = el.textContent;
		// Hold the final width while counting, in em so it survives a font-size change.
		el.classList.add('fx-num');
		el.style.minWidth = '';
		el.textContent = fmt(to);
		el.style.minWidth = el.getBoundingClientRect().width / parseFloat(getComputedStyle(el).fontSize) + 'em';
		el.textContent = before;
		tween(el, 700, (p) => {
			const value = p === 1 ? to : from + (to - from) * (1 - (1 - p) ** 4);
			counted.set(el, value);
			el.textContent = fmt(value);
			if (p === 1) el.style.minWidth = '';
		});
	}

	/* Lightbox */
	let box;
	function buildBox() {
		const button = (name, path) => `<button type="button" class="btn ghost" data-do="${name}">` +
			`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
		const dialog = make('dialog', 'fx-box');
		dialog.innerHTML = `<div class="fx-bar"><span></span>${button('close', 'M5 5l14 14M19 5L5 19')}</div>
			<div class="fx-track"></div>
			<div class="fx-foot"><div aria-live="polite"><p></p><p class="credit"></p></div>
			<div class="fx-nav">${button('prev', 'M15 4l-8 8 8 8')}${button('next', 'M9 4l8 8-8 8')}</div></div>`;
		document.body.append(dialog);
		const [counter, track, caption, credit, close, prev, next] =
			['span', '.fx-track', 'p', '.credit', '[data-do=close]', '[data-do=prev]', '[data-do=next]']
				.map((s) => dialog.querySelector(s));
		let photos = [], index = 0, aim = null, width = 0;

		function show(i) {
			index = i;
			const p = photos[i];
			[i, i + 1, i - 1].forEach((n) => {
				const img = track.children[n] && track.children[n].firstChild;
				if (img && !img.src) img.src = photos[n].file;
			});
			counter.textContent = `${i + 1} / ${photos.length}`;
			caption.textContent = p.caption || p.alt || '';
			credit.textContent = [p.author && `${labels.photo}: ${p.author}`, p.license].filter(Boolean).join(', ');
			if (p.source) {
				const link = /^https?:/i.test(p.source);
				const a = make(link ? 'a' : 'span', '');
				a.textContent = link ? labels.source : ` (${p.source})`;
				if (link) Object.assign(a, { href: p.source, target: '_blank', rel: 'noopener noreferrer' });
				credit.append(a);
			}
			attr(prev, { 'aria-disabled': i === 0 });
			attr(next, { 'aria-disabled': i === photos.length - 1 });
		}
		function go(i, jump) {
			i = clamp(i, 0, photos.length - 1);
			if (i === index && !jump) return;
			show(i);
			aim = i;
			track.scrollTo({ left: i * width, behavior: jump || calm.matches ? 'instant' : 'smooth' });
		}
		track.addEventListener('scroll', () => {
			if (!dialog.open || track.clientWidth !== width) return; // caused by a resize
			const at = track.scrollLeft / width;
			if (aim === null) {
				const i = clamp(Math.round(at), 0, photos.length - 1);
				if (i !== index) show(i);
			} else if (Math.abs(at - aim) < .02) aim = null; // our own scroll has arrived
		});
		['pointerdown', 'wheel'].forEach((type) =>
			track.addEventListener(type, () => { aim = null; }, { passive: true }));
		new ResizeObserver(() => {
			width = track.clientWidth;
			track.scrollTo({ left: index * width, behavior: 'instant' });
		}).observe(track);
		dialog.addEventListener('click', (e) => {
			const button = e.target.closest('button');
			if (button === prev) go(index - 1);
			else if (button === next) go(index + 1);
			else if (button || e.target.className === 'fx-slide') dialog.close();
		});
		dialog.addEventListener('keydown', (e) => {
			const to = { ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: photos.length - 1 }[e.key];
			if (to === undefined || e.altKey || e.ctrlKey || e.metaKey) return;
			e.preventDefault();
			go(to);
		});
		const root = document.documentElement;
		dialog.addEventListener('close', () => root.classList.remove('fx-lock'));

		return {
			go: (i) => go(i),
			close: () => dialog.close(),
			open(list, start) {
				photos = list;
				[[dialog, 'gallery'], [close, 'close'], [prev, 'prev'], [next, 'next']]
					.forEach(([el, name]) => attr(el, { 'aria-label': labels[name] }));
				track.replaceChildren(...list.map((p) => {
					const slide = make('div', 'fx-slide');
					slide.append(Object.assign(new Image(), { alt: p.alt || '' }));
					return slide;
				}));
				if (root.scrollHeight > innerHeight) root.classList.add('fx-lock');
				if (!dialog.open) dialog.showModal();
				width = track.clientWidth;
				go(start, true);
			},
		};
	}
	function gallery(photos, startIndex = 0) {
		if (!photos || !photos.length) return;
		box = box || buildBox();
		box.open(photos, startIndex);
		return box;
	}

	/* Tilt */
	function tilt(el) {
		if (el.classList.contains('fx-tilt')) return;
		el.classList.add('fx-tilt');
		const img = el.querySelector('img');
		const set = (a, b) => { el.style.transform = a; if (img) img.style.transform = b; };
		let rect = null, frame = 0;
		el.addEventListener('pointerenter', (e) => {
			if (mouse.matches && !calm.matches && e.pointerType !== 'touch') rect = el.getBoundingClientRect();
		});
		el.addEventListener('pointermove', (e) => {
			if (!rect) return;
			const x = clamp((e.clientX - rect.left) / rect.width, 0, 1) - .5;
			const y = clamp((e.clientY - rect.top) / rect.height, 0, 1) - .5;
			cancelAnimationFrame(frame);
			frame = requestAnimationFrame(() => set(
				`perspective(900px) rotateX(${-y * 5}deg) rotateY(${x * 5}deg)`,
				`scale(1.07) translate(${-x * 5}%,${-y * 5}%)`));
		});
		el.addEventListener('pointerleave', () => { cancelAnimationFrame(frame); rect = null; set('', ''); });
	}

	/* Scroll parallax */
	// Scaling by 1 + factor gives exactly the room the travel needs, so edges never show.
	function parallax(el, factor = .15) {
		onScroll(() => {
			const r = el.parentElement.getBoundingClientRect();
			if (r.bottom < 0 || r.top > innerHeight) return;
			const p = clamp((r.top + r.height / 2 - innerHeight / 2) / ((innerHeight + r.height) / 2), -1, 1);
			el.style.transform = calm.matches ? '' :
				`translate3d(0,${-p * factor * r.height / 2}px,0) scale(${1 + factor})`;
		});
	}

	/* Scroll progress */
	function progress(el) {
		el.classList.add('fx-progress');
		onScroll(() => {
			const room = document.documentElement.scrollHeight - innerHeight;
			el.style.transform = `scaleX(${room > 0 ? clamp(scrollY / room, 0, 1) : 0})`;
		});
	}

	/* Elevation profile */
	const profiles = new WeakMap();
	let uid = 0;
	function elevation(svg, points) {
		if (profiles.has(svg)) profiles.get(svg)();
		points = points.slice().sort((a, b) => a.d - b.d);
		const id = `fx-elev-${++uid}`;
		const end = points.length - 1;
		const first = points[0].d;
		const span = points[end].d - first || 1;
		const top = Math.max(1, ...points.map((p) => p.h));
		const left = 46, right = 10, foot = 26;
		let head = 32;
		let active = points.findIndex((p) => p.h === top); // the highest point is the resting readout
		let W = 0, H = 0, X, Y, drawn = false;

		function select(i, announce) {
			active = clamp(i, 0, end);
			const p = points[active];
			const name = p.label || p.stop;
			const facts = `km ${nl.format(p.d)}, ${nl.format(p.h)} m`;
			attr(svg, { 'aria-valuenow': active, 'aria-valuetext': name ? `${name}, ${facts}` : facts });
			if (W) {
				const x = X(p.d), y = Y(p.h);
				const [guide, mark, read] = ['.guide', '.mark', '.read'].map((s) => svg.querySelector(s));
				attr(guide, { d: `M${x} ${head - 8}V${H - foot}` });
				attr(mark, { transform: `translate(${x - 9} ${y - 9}) scale(.75)` });
				read.firstChild.textContent = name ? `${name}  ` : '';
				read.lastChild.textContent = facts;
				const half = read.getComputedTextLength() / 2;
				read.setAttribute('x', clamp(x, half, Math.max(half, W - half)));
			}
			// Lets the page follow along, e.g. to highlight the same stop on a map.
			if (announce) svg.dispatchEvent(new CustomEvent('fx:elevation', { detail: p, bubbles: true }));
		}

	// Stops sit on the ridge; their names go above it, in rows when wide and upright when narrow.
		const stops = points.filter((p) => p.stop);
		function flags(w) {
			const x = (p) => left + (p.d - first) / span * (w - left - right);
			const t = document.createElementNS('http://www.w3.org/2000/svg', 'text');
			svg.append(t);
			const list = stops.map((p) => { t.textContent = p.stop; return { p, x: x(p), w: t.getComputedTextLength() }; });
			t.remove();
			if (w >= 1000) {
				for (let i = list.length - 1; i >= 0; i--) {
					const a = list[i];
					a.at = Math.min(a.x, w - a.w - 8);
					a.row = Math.max(0, ...list.slice(i + 1).filter((b) => b.at < a.at + a.w + 22).map((b) => b.row + 1));
				}
				return { list, wide: true, room: (Math.max(0, ...list.map((a) => a.row)) + 1) * 19 + 14 };
			}
			list.forEach((a, i) => { a.at = Math.max(a.x, i ? list[i - 1].at + 15 : 8); });
			for (let i = list.length - 1, m = w - 8; i >= 0; i--, m -= 15) { list[i].at = Math.min(list[i].at, m); m = list[i].at; }
			return { list, wide: false, room: Math.max(0, ...list.map((a) => a.w)) + 26 };
		}

		function draw() {
			const wide = svg.getBoundingClientRect().width;
			if (!wide) return;
			const f = stops.length ? flags(wide) : null;
			head = 32 + (f ? f.room : 0);
			svg.style.height = `${240 + (f ? f.room : 0)}px`;
			const r = svg.getBoundingClientRect();
			if (!r.width || !r.height || (r.width === W && r.height === H)) return;
			W = r.width;
			H = r.height;
			const base = H - foot;
			X = (d) => left + (d - first) / span * (W - left - right);
			Y = (h) => base - h / top * (base - head);
			const line = 'M' + points.map((p) => `${X(p.d).toFixed(1)} ${Y(p.h).toFixed(1)}`).join('L');
			const gap = top > 2000 ? 1000 : top > 800 ? 500 : 100;
			let rules = '';
			for (let h = 0; h <= top; h += gap) {
				rules += `<path class="rule" d="M${left} ${Y(h)}H${W - right}"/>` +
					`<text class="dim" x="${left - 8}" y="${Y(h) + 4}" text-anchor="end">${nl.format(h)}</text>`;
			}
			svg.setAttribute('viewBox', `0 0 ${W} ${H}`);
			svg.innerHTML = `<linearGradient id="${id}" x2="0" y2="1"><stop stop-opacity=".5"/><stop offset="1" stop-opacity=".06"/></linearGradient>
				${rules}<path class="area" fill="url(#${id})" d="${line}V${base}H${left}Z"/><path class="ridge" d="${line}"/>
				<path class="guide"/><path class="mark" d="${CROSS}"/><text class="read" y="14" text-anchor="middle"><tspan></tspan><tspan class="dim"></tspan></text>`;

			if (f) {
				const low = head - 12;
				svg.querySelector('.ridge').insertAdjacentHTML('afterend', f.list.map((a) => {
					const y = Y(a.p.h), ty = low - a.row * 19;
					return (f.wide ? `<path class="stem" d="M${a.x} ${y}V${ty - 9}"/><text x="${a.at + 7}" y="${ty}">${a.p.stop}</text>`
						: `<path class="stem" d="M${a.x} ${y}V${low + 6}L${a.at} ${low - 6}"/><text transform="translate(${a.at + 4} ${low - 10}) rotate(-90)">${a.p.stop}</text>`) +
						`<circle class="dot" cx="${a.x}" cy="${y}" r="4"/>`;
				}).join(''));
			}

			// Place names under the baseline: both ends first, then whatever still fits.
			const named = points.filter((p) => p.label);
			const taken = [];
			new Set([named[0], named[named.length - 1], ...named]).forEach((p) => {
				if (!p) return;
				const t = svg.querySelector('.dim').cloneNode();
				t.textContent = p.label;
				svg.append(t);
				const half = t.getComputedTextLength() / 2;
				const x = clamp(X(p.d), half, Math.max(half, W - half));
				if (taken.some(([at, h]) => Math.abs(x - at) < half + h + 12)) return t.remove();
				attr(t, { x: x + half, y: H - 7 });
				taken.push([x, half]);
			});
			select(active);

			if (!drawn && !calm.matches) {
				const ridge = svg.querySelector('.ridge');
				const n = ridge.getTotalLength();
				const runs = [
					ridge.animate({ strokeDasharray: [n, n], strokeDashoffset: [n, 0] }, { duration: 900, easing: 'ease-in-out' }),
					svg.querySelector('.area').animate({ opacity: [0, 1] }, 900),
				];
				setTimeout(() => runs.forEach((a) => a.cancel()), 1200); // never stays half drawn
			}
			drawn = true;
		}

		function point(e) {
			const d = first + (e.clientX - svg.getBoundingClientRect().left - left) / (W - left - right) * span;
			const off = (p) => Math.abs(p.d - d);
			const best = points.reduce((b, p, i) => (off(p) < off(points[b]) ? i : b), 0);
			if (best !== active) select(best, true);
		}
		const stop = new AbortController();
		const on = (type, fn) => svg.addEventListener(type, fn, { signal: stop.signal });
		on('pointermove', point);
		on('pointerdown', point);
		on('keydown', (e) => {
			const to = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: end }[e.key];
			if (to === undefined) return;
			e.preventDefault();
			select(to, true);
		});

		svg.classList.add('fx-elev');
		attr(svg, { tabindex: 0, role: 'slider', 'aria-label': labels.elevation, 'aria-valuemin': 0, 'aria-valuemax': end });
		const sizes = new ResizeObserver(draw);
		sizes.observe(svg);
		draw();
		profiles.set(svg, () => { stop.abort(); sizes.disconnect(); });
	}

	window.FX = { labels, cross, marquee, flap, count, gallery, tilt, parallax, progress, elevation };
})();
