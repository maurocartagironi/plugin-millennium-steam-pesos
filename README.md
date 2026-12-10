# Steam en Pesos

Plugin de [Millennium](https://steambrew.app/) que muestra, debajo de cada precio en dólares de la tienda de Steam, cuánto vas a pagar en pesos argentinos.

- Debajo de cada precio en USD aparece el equivalente en pesos con IVA.
- Más chico, el total sumando también Ingresos Brutos (2% en CABA y Provincia de Buenos Aires, configurable).
- Al pasar el mouse por el precio en pesos se ve el desglose: dólar oficial, IVA, Ingresos Brutos y total.

Los precios tachados (originales de una oferta) no se convierten.

## Cómo calcula

```
pesos     = USD × dólar oficial × (1 + IVA%)
con IIBB  = USD × dólar oficial × (1 + IVA% + IIBB%)
```

- La cotización es el dólar oficial vendedor de [dolarapi.com](https://dolarapi.com), guardada en memoria durante 30 minutos.
- Desde abril de 2025, las compras en Steam con tarjeta argentina pagan IVA del 21% (sin la percepción del 30%). Algunas provincias cobran además Ingresos Brutos.
- El banco convierte con su propia cotización al cierre del resumen, así que el monto final puede variar un poco. Tomalo como una estimación.

## Ajustes

En Millennium → Plugins → Steam en Pesos:

- **IVA (%)**: 21 por defecto.
- **Ingresos Brutos (%)**: 2 por defecto. Con 0 se oculta el renglón.
- **Cotización manual**: con 0 usa el dólar oficial automático.

## Compilar desde el código

```bash
bun install
bun run build
```

`starlight` detecta la instalación de Millennium y deja el plugin instalado.

## Plugin relacionado

[Wishlist Total](https://github.com/maurocartagironi/plugin-millennium-favs-total-amount) suma el costo de toda tu lista de deseados. Si tenés los dos instalados, Steam en Pesos también muestra los pesos debajo de cada monto de ese panel.

## Desarrollo con IA

Este plugin se desarrolló con la ayuda de Claude (Anthropic).

## Licencia

[MIT](LICENSE)
