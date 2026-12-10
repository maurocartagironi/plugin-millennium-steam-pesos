/**
 * Steam en Pesos — se inyecta en las páginas de la tienda dentro del cliente.
 *  1. Debajo de cada precio en USD agrega el equivalente en pesos con impuestos.
 *  2. En la página de lista de deseados muestra un panel con el total.
 */

type Pricing = { rate: number; source: string; iva: number; extra: number; error?: string };

const MARK = 'data-sep-done';
const TAG_CLASS = 'sep-ars';
const PANEL_ID = 'sep-wishlist-panel';
const TIP_ID = 'sep-tooltip';

// "$19.99 USD", "US$ 19,99", "USD 1,234.56", "$ 19.99"
const PRICE_RE = /^(?:US\$|USD|\$)\s?(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{1,2})?|\d+(?:[.,]\d{1,2})?)\s?(?:USD)?$/i;

let pricing: Pricing | null = null;

// Millennium a veces entrega el JSON ya parseado
const asObject = <T,>(v: unknown): T => (typeof v === 'string' ? JSON.parse(v) : v) as T;

function isStorePage() {
	return /^https:\/\/store\.steampowered\.com\//.test(location.href);
}

function parseUsd(raw: string): number | null {
	const m = raw.trim().match(PRICE_RE);
	if (!m) return null;
	let num = m[1];
	const lastSep = Math.max(num.lastIndexOf('.'), num.lastIndexOf(','));
	// Si el último separador tiene 1-2 dígitos después, es el decimal
	if (lastSep !== -1 && num.length - lastSep - 1 <= 2) {
		num = num.slice(0, lastSep).replace(/[.,]/g, '') + '.' + num.slice(lastSep + 1);
	} else {
		num = num.replace(/[.,]/g, '');
	}
	const value = parseFloat(num);
	return isFinite(value) ? value : null;
}

/** Dólar oficial + IVA (lo que paga cualquiera con tarjeta argentina) */
function toArs(usd: number, p: Pricing) {
	return usd * p.rate * (1 + p.iva / 100);
}

/** Además con Ingresos Brutos (CABA / Prov. Buenos Aires y otras provincias) */
function toArsIibb(usd: number, p: Pricing) {
	return usd * p.rate * (1 + p.iva / 100 + p.extra / 100);
}

const arsFmt = new Intl.NumberFormat('es-AR', { style: 'currency', currency: 'ARS', maximumFractionDigits: 0 });
const rateFmt = new Intl.NumberFormat('es-AR', { maximumFractionDigits: 2 });
const usdFmt = new Intl.NumberFormat('es-AR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

/* ---------- 1. Precios en pesos ---------- */

function annotate(root: ParentNode) {
	if (!pricing || pricing.rate <= 0) return;

	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
		acceptNode(node) {
			const parent = node.parentElement;
			if (!parent) return NodeFilter.FILTER_REJECT;
			if (parent.closest(`.${TAG_CLASS}, #${PANEL_ID}, #${TIP_ID}, script, style, input, textarea`)) return NodeFilter.FILTER_REJECT;
			const text = node.textContent?.trim() ?? '';
			if (text.length < 2 || text.length > 20) return NodeFilter.FILTER_REJECT;
			return PRICE_RE.test(text) ? NodeFilter.FILTER_ACCEPT : NodeFilter.FILTER_REJECT;
		},
	});

	const targets: Text[] = [];
	while (walker.nextNode()) targets.push(walker.currentNode as Text);

	for (const node of targets) {
		const el = node.parentElement!;
		if (el.hasAttribute(MARK)) continue;
		// Los precios tachados (originales) no hace falta convertirlos
		if (el.closest('[class*="original" i], strike, s, del')) continue;

		const usd = parseUsd(node.textContent ?? '');
		if (usd === null || usd <= 0) continue;

		el.setAttribute(MARK, '1');
		const tag = document.createElement('div');
		tag.className = TAG_CLASS;
		tag.textContent = `≈ ${arsFmt.format(toArs(usd, pricing))}`;
		tag.dataset.usd = String(usd);
		if (pricing.extra > 0) {
			const alt = document.createElement('span');
			alt.className = 'sep-alt';
			alt.textContent = `con IIBB ≈ ${arsFmt.format(toArsIibb(usd, pricing))}`;
			tag.appendChild(alt);
		}
		el.appendChild(tag);
	}
}

function injectStyles() {
	if (document.getElementById('sep-styles')) return;
	const style = document.createElement('style');
	style.id = 'sep-styles';
	style.textContent = `
		.${TAG_CLASS} { font-size: 10px; line-height: 1.2; opacity: .75; color: #9fd36b; white-space: nowrap; font-weight: normal; cursor: help; }
		.${TAG_CLASS}:hover { opacity: 1; }
		.${TAG_CLASS} .sep-alt { display: block; font-size: 9px; color: #8f98a0; opacity: .85; }
		#${TIP_ID} { display: none; position: fixed; z-index: 100000; min-width: 280px; pointer-events: none;
			background: #171d25f5; color: #c7d5e0; border: 1px solid #3d4450; border-radius: 4px;
			padding: 10px 12px; font: 12px/1.5 "Motiva Sans", Arial, sans-serif; box-shadow: 0 4px 14px #000a; text-align: left; }
		#${TIP_ID} .r { display: flex; justify-content: space-between; gap: 16px; }
		#${TIP_ID} .total { border-top: 1px solid #3d4450; margin-top: 4px; padding-top: 4px; color: #9fd36b; font-weight: bold; }
		#${TIP_ID} .note { margin-top: 6px; font-size: 10px; opacity: .6; }
		#${TIP_ID} .alt { margin-top: 6px; padding-top: 4px; border-top: 1px dashed #3d4450; font-size: 11px; color: #8f98a0; }
		#${PANEL_ID} { position: fixed; right: 16px; bottom: 16px; z-index: 99999; min-width: 260px;
			background: #1b2838f2; color: #c7d5e0; border: 1px solid #66c0f4; border-radius: 6px;
			padding: 12px 14px; font-family: "Motiva Sans", Arial, sans-serif; font-size: 13px; box-shadow: 0 4px 16px #0008; }
		#${PANEL_ID} h4 { margin: 0 0 8px; color: #fff; font-size: 14px; display: flex; justify-content: space-between; }
		#${PANEL_ID} .row { display: flex; justify-content: space-between; gap: 12px; margin: 3px 0; }
		#${PANEL_ID} .big { color: #9fd36b; font-size: 18px; font-weight: bold; }
		#${PANEL_ID} .mid { color: #9fd36b; font-size: 15px; font-weight: bold; }
		#${PANEL_ID} .sec { padding: 6px 0; border-top: 1px solid #ffffff1a; }
		#${PANEL_ID} .sec.grand { border-top: 1px solid #66c0f4; margin-top: 2px; }
		#${PANEL_ID} .t { color: #fff; }
		#${PANEL_ID} .sub { font-size: 11px; opacity: .65; max-width: 280px; }
		#${PANEL_ID} .muted { opacity: .65; font-size: 11px; margin-top: 6px; }
		#${PANEL_ID} button { background: none; border: none; color: #66c0f4; cursor: pointer; font-size: 12px; padding: 0; }
	`;
	document.head.appendChild(style);
}

/* ---------- Tooltip con el desglose ---------- */


function breakdownHtml(usd: number, p: Pricing) {
	const base = usd * p.rate;
	const iva = base * (p.iva / 100);
	const extra = base * (p.extra / 100);
	const row = (label: string, value: string, cls = '') => `<div class="r ${cls}"><span>${label}</span><span>${value}</span></div>`;
	const fecha = p.source.startsWith('oficial ') ? new Date(p.source.slice(8)).toLocaleDateString('es-AR') : '';
	return [
		row('Precio en Steam', `US$ ${usdFmt.format(usd)}`),
		row(`× Dólar oficial ($ ${rateFmt.format(p.rate)})`, arsFmt.format(base)),
		row(`+ IVA servicios digitales (${p.iva}%)`, arsFmt.format(iva)),
		row('Total con IVA', arsFmt.format(base + iva), 'total'),
		p.extra
			? `<div class="alt">${row(`+ Ingresos Brutos (${p.extra}%)`, arsFmt.format(extra))}${row('Total con IIBB (CABA / Prov. Bs. As.)', arsFmt.format(base + iva + extra))}</div>`
			: '',
		`<div class="note">${p.source === 'manual' ? 'Cotización manual' : `Dólar oficial venta${fecha ? ` del ${fecha}` : ''} (dolarapi.com)`}.<br>El banco convierte con su cotización al cierre del resumen.</div>`,
	].join('');
}

function setupTooltip() {
	if (document.getElementById(TIP_ID)) return;
	const tip = document.createElement('div');
	tip.id = TIP_ID;
	document.body.appendChild(tip);

	document.addEventListener('mouseover', (e) => {
		const tag = (e.target as Element | null)?.closest?.(`.${TAG_CLASS}`) as HTMLElement | null;
		if (!tag || !pricing) return;
		tip.innerHTML = breakdownHtml(parseFloat(tag.dataset.usd || '0'), pricing);
		tip.style.display = 'block';
		const r = tag.getBoundingClientRect();
		const w = tip.offsetWidth, h = tip.offsetHeight;
		let left = r.left;
		let top = r.bottom + 6;
		if (left + w > window.innerWidth - 8) left = window.innerWidth - w - 8;
		if (top + h > window.innerHeight - 8) top = r.top - h - 6;
		tip.style.left = `${Math.max(8, left)}px`;
		tip.style.top = `${Math.max(8, top)}px`;
	});
	document.addEventListener('mouseout', (e) => {
		const from = (e.target as Element | null)?.closest?.(`.${TAG_CLASS}`);
		const to = (e.relatedTarget as Element | null)?.closest?.(`.${TAG_CLASS}`);
		if (from && from !== to) tip.style.display = 'none';
	});
	window.addEventListener('scroll', () => (tip.style.display = 'none'), { passive: true });
}

/* ---------- 2. Total de la lista de deseados ---------- */

type PriceOverview = { currency: string; initial: number; final: number; discount_percent: number };

async function getMyWishlistAppIds(): Promise<number[]> {
	const res = await fetch('/dynamicstore/userdata/', { credentials: 'include' });
	const data = await res.json();
	return Array.isArray(data?.rgWishlist) ? data.rgWishlist : [];
}

async function getPrices(appids: number[], onProgress: (done: number) => void) {
	const result: Record<number, PriceOverview | null> = {};
	const BATCH = 50;
	for (let i = 0; i < appids.length; i += BATCH) {
		const chunk = appids.slice(i, i + BATCH);
		try {
			const res = await fetch(`/api/appdetails?appids=${chunk.join(',')}&filters=price_overview&cc=ar`);
			const data = await res.json();
			for (const id of chunk) {
				const entry = data?.[id];
				result[id] = entry?.success && entry.data?.price_overview ? entry.data.price_overview : null;
			}
		} catch (e) {
			console.error('[Steam en Pesos] Error pidiendo precios', e);
			for (const id of chunk) result[id] = null;
		}
		onProgress(Math.min(i + BATCH, appids.length));
	}
	return result;
}

/* Tipo de cada artículo (game, dlc, hardware…). No cambia, así que se cachea. */
const TYPE_CACHE_KEY = 'sep-app-types-v1';

function loadTypeCache(): Record<string, { type: string; name: string }> {
	try {
		return JSON.parse(localStorage.getItem(TYPE_CACHE_KEY) || '{}');
	} catch {
		return {};
	}
}

function saveTypeCache(cache: Record<string, { type: string; name: string }>) {
	try {
		localStorage.setItem(TYPE_CACHE_KEY, JSON.stringify(cache));
	} catch {
		/* sin storage, no pasa nada */
	}
}

async function getTypes(appids: number[], onProgress: (done: number) => void) {
	const cache = loadTypeCache();
	const missing = appids.filter((id) => !cache[id]);
	let done = appids.length - missing.length;
	onProgress(done);

	const CONCURRENCY = 4;
	let next = 0;
	const worker = async () => {
		while (next < missing.length) {
			const id = missing[next++];
			try {
				const res = await fetch(`/api/appdetails?appids=${id}&filters=basic&cc=ar`);
				const data = await res.json();
				const d = data?.[id]?.data;
				if (d?.type) cache[id] = { type: String(d.type).toLowerCase(), name: d.name ?? String(id) };
			} catch {
				/* si falla, se trata como juego */
			}
			onProgress(++done);
		}
	};
	await Promise.all(Array.from({ length: CONCURRENCY }, worker));
	saveTypeCache(cache);
	return cache;
}

const SOFTWARE_TYPES = new Set(['game', 'dlc', 'demo', 'music', 'mod', 'episode', 'series', 'video', 'application', 'advertising']);

function renderPanel(html: string) {
	let panel = document.getElementById(PANEL_ID);
	if (!panel) {
		panel = document.createElement('div');
		panel.id = PANEL_ID;
		document.body.appendChild(panel);
	}
	panel.innerHTML = html;
	panel.querySelector('[data-sep="close"]')?.addEventListener('click', () => panel!.remove());
	panel.querySelector('[data-sep="refresh"]')?.addEventListener('click', () => showWishlistTotal());
}

const header = `<h4>Lista de deseados <span><button data-sep="refresh">↻</button>&nbsp;&nbsp;<button data-sep="close">✕</button></span></h4>`;

async function showWishlistTotal() {
	if (!pricing) return;
	renderPanel(`${header}<div>Leyendo tu lista…</div>`);

	let appids: number[];
	try {
		appids = await getMyWishlistAppIds();
	} catch {
		renderPanel(`${header}<div>No pude leer tu lista. ¿Estás logueado en la tienda?</div>`);
		return;
	}
	if (appids.length === 0) {
		renderPanel(`${header}<div>Tu lista de deseados está vacía.</div>`);
		return;
	}

	const prices = await getPrices(appids, (done) => renderPanel(`${header}<div>Consultando precios… ${done}/${appids.length}</div>`));
	const priced = appids.filter((id) => prices[id]);
	const types = await getTypes(priced, (done) => renderPanel(`${header}<div>Revisando artículos… ${done}/${priced.length}</div>`));

	let finalCents = 0, initialCents = 0, count = 0, onSale = 0, noPrice = 0, hwCents = 0;
	const hwNames: string[] = [];
	const detail: string[] = [];

	for (const id of appids) {
		const p = prices[id];
		if (!p) { noPrice++; detail.push(`${id}: sin precio`); continue; }
		const t = types[id];
		const isHardware = t ? !SOFTWARE_TYPES.has(t.type) : false;
		detail.push(`${id} [${t?.type ?? '?'}] ${t?.name ?? ''}: ${p.currency} ${(p.final / 100).toFixed(2)}${isHardware ? '  ← excluido' : ''}`);
		if (isHardware) { hwCents += p.final; hwNames.push(t!.name); continue; }
		count++;
		finalCents += p.final;
		initialCents += p.initial;
		if (p.discount_percent > 0) onSale++;
	}
	console.log('[Steam en Pesos] Precios usados:\n' + detail.join('\n'));

	const usd = finalCents / 100;
	const usdFull = initialCents / 100;
	const savingUsd = usdFull - usd;

	const p = pricing!;
	const otherUsd = hwCents / 100;
	const allUsd = usd + otherUsd;

	const section = (title: string, subtitle: string, amountUsd: number, big = false) => `
		<div class="sec ${big ? 'grand' : ''}">
			<div class="row"><span class="t">${title}</span><span>US$ ${usdFmt.format(amountUsd)}</span></div>
			${subtitle ? `<div class="sub">${subtitle}</div>` : ''}
			<div class="${big ? 'big' : 'mid'}">${arsFmt.format(toArs(amountUsd, p))}</div>
			${p.extra > 0 ? `<div class="sub">con IIBB (${p.extra}%) ≈ ${arsFmt.format(toArsIibb(amountUsd, p))}</div>` : ''}
		</div>`;

	renderPanel(`
		${header}
		${section('Juegos y DLCs', `${count} artículos${onSale ? ` · ${onSale} en oferta (ahorrás ${arsFmt.format(toArs(savingUsd, pricing))})` : ''}`, usd)}
		${hwNames.length ? section('Resto de la lista', hwNames.join(', '), otherUsd) : ''}
		${hwNames.length ? section('Total de toda la lista', `${count + hwNames.length} artículos con precio`, allUsd, true) : ''}
		<div class="muted">
			${noPrice ? `${noPrice} sin precio (gratis, sin lanzar o no disponibles en tu región)<br>` : ''}
			Dólar $ ${rateFmt.format(pricing.rate)} · IVA ${pricing.iva}%${pricing.extra ? ` · IIBB ${pricing.extra}%` : ''}
		</div>
	`);
}

function isWishlistPage() {
	return /store\.steampowered\.com\/wishlist\//.test(location.href);
}

/* ---------- Arranque ---------- */

export default async function main() {
	if (!isStorePage()) return;

	try {
		pricing = asObject<Pricing>(await backend.getPricing());
	} catch (e) {
		console.error('[Steam en Pesos] No se pudo obtener la cotización', e);
		return;
	}
	if (!pricing || pricing.rate <= 0) {
		console.warn('[Steam en Pesos] Sin cotización disponible', pricing?.error);
		return;
	}

	const start = () => {
		injectStyles();
		setupTooltip();
		annotate(document.body);

		let pending = false;
		new MutationObserver(() => {
			if (pending) return;
			pending = true;
			requestAnimationFrame(() => {
				pending = false;
				annotate(document.body);
			});
		}).observe(document.body, { childList: true, subtree: true, characterData: true });

		if (isWishlistPage()) showWishlistTotal();
	};

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
	else start();
}
