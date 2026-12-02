# FrontLaraShop

Interfaz en Angular 19 para el punto de venta LaraShop. Desde el navegador puedes abrir caja, buscar productos por nombre o código de barras, registrar ventas en efectivo y hacer el corte. El inventario muestra productos y existencias. El panel de administración permite gestionar el catálogo, empleados, proveedores, categorías y descuentos, además de consultar estadísticas, alertas de stock bajo e historial de empleados.

## Desarrollo local

Necesitas Node.js compatible con Angular 19, npm y ApiLaraShop en ejecución. Consulta el README de `ApiLaraShop` para preparar MySQL y arrancar la API.

Desde esta carpeta:

```bash
npm ci
npm start
```

Abre `http://localhost:4200` e inicia sesión con una cuenta de empleado registrada en la API. La URL del backend se configura en [environment.ts](src/environments/environment.ts) y por defecto es `http://localhost:8001/v1`.

La interfaz consume las respuestas `{ items, total }` del backend para productos e historial. El historial por empleado carga diez registros por página y las alertas de inventario se reciben por WebSocket.

## Compilación y pruebas

- `npm run build` genera la compilación en `dist/`.
- `npm test` ejecuta las pruebas unitarias con Karma y requiere Chrome disponible.

Al registrar una venta, la pantalla muestra el resultado de la impresión. Usa
**Último ticket** para volver al folio más reciente o **Reimprimir ticket** para
enviar ese folio a la impresora sin volver a cobrar.

En caja, **Buscar ticket por folio** permite recuperar una venta anterior. La
búsqueda abre el ticket para revisarlo antes de solicitar la impresión.
Los importes del cobro vienen de la cotización de la API. Si cambian antes de
guardar la venta, caja muestra el nuevo importe y pide confirmarlo de nuevo.
