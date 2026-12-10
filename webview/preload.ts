/**
 * Steam en Pesos: se inyecta en las páginas de la tienda dentro del cliente.
 * Debajo de cada precio en USD agrega el equivalente en pesos con impuestos,
 * y al pasar el mouse muestra el desglose del cálculo.
 */

type Pricing = { rate: number; source: string; iva: number; extra: number; error?: string };

const MARK = 'data-sep-done';
const TAG_CLASS = 'sep-ars';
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


/* ---------- Precios en pesos ---------- */

function annotate(root: ParentNode) {
	if (!pricing || pricing.rate <= 0) return;

	const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, {
		acceptNode(node) {
			const parent = node.parentElement;
			if (!parent) return NodeFilter.FILTER_REJECT;
			// [data-no-ars]: zonas de otros plugins (por ejemplo el total de deseados) que no hay que convertir
			if (parent.closest(`.${TAG_CLASS}, #${TIP_ID}, [data-no-ars], script, style, input, textarea`)) return NodeFilter.FILTER_REJECT;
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
	};

	if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start, { once: true });
	else start();
}
