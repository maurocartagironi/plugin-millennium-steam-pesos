# Steam en Pesos — plugin de Millennium

- Debajo de cada precio en USD de la tienda muestra el equivalente en pesos (dólar oficial + IVA 21%) y, más chico, el total sumando Ingresos Brutos (2% en CABA / Prov. Buenos Aires, configurable).
- Al pasar el mouse por el precio en pesos aparece un tooltip con el desglose.
- En tu lista de deseados aparece un panel con el total de juegos y DLCs, el resto de la lista (hardware, etc.) y el total general. Los artículos sin precio en Argentina quedan fuera.

## Requisitos

- Millennium actualizado (versión con plugins en Lua, v3.4.0 o superior).
- [Bun](https://bun.com/): `powershell -c "irm bun.sh/install.ps1 | iex"`

## Instalar

```bash
bun install
bun run build
```

`starlight` detecta Millennium y deja el plugin instalado. Después:
Steam → Millennium → Plugins → activar **Steam en Pesos** → reiniciar Steam.

Para desarrollar con recarga automática: `bun run dev`.

## Cómo calcula

`pesos = USD × dólar oficial (venta, dolarapi.com) × (1 + IVA%)`

`con IIBB = USD × dólar oficial × (1 + IVA% + IIBB%)`

- Desde abril de 2025 Steam no tiene la percepción del 30%; queda el IVA del 21%.
- Ingresos Brutos se ajusta en los ajustes del plugin (0 para ocultar el renglón).
- La cotización se cachea 30 minutos. Podés fijar una manual en los ajustes.
- El banco convierte con el dólar del día anterior al cierre del resumen, así que el monto final puede variar un poco.

## Estructura

- `backend/rpc_functions.lua`: cotización (dolarapi) y ajustes.
- `webview/preload.ts`: se inyecta en la tienda; agrega los precios en pesos y el panel de deseados.
- `frontend/index.tsx`: pantalla de ajustes dentro de Millennium.
