# Tipografías de marca (autohosteadas)

Archivos que `layout.tsx` carga con `next/font/local`. Están versionados
para que `next build` no dependa de fonts.googleapis.com (la descarga fallaba
de forma intermitente en CI).

| Archivo | Familia | Pesos usados | Origen |
| --- | --- | --- | --- |
| `Raleway-latin.woff2` | Raleway (variable) | 500–800 | Google Fonts, `raleway/v37`, subset `latin` |
| `SourceSans3-latin.woff2` | Source Sans 3 (variable) | 400–700 | Google Fonts, `sourcesans3/v20`, subset `latin` |

Son los mismos archivos que `next/font/google` descargaba en cada build
(Google sirve un único woff2 variable por familia y subset).

## Si hay que volver a descargarlas

Google Fonts entrega un archivo distinto según el User-Agent. Con un Chrome
reciente devuelve una Raleway con números de estilo antiguo ("8oo"); con el
User-Agent que usa `next/font/google` devuelve la versión con números
alineados ("800"), que es la que la app venía mostrando. Usar ese mismo UA:

```bash
curl -A "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/104.0.0.0 Safari/537.36" \
  "https://fonts.googleapis.com/css2?family=Raleway:wght@500;600;700;800&family=Source+Sans+3:wght@400;600;700&display=swap"
```

y bajar los `src` del bloque `/* latin */` de cada familia.

## Licencia

Ambas familias están bajo la SIL Open Font License 1.1 — ver `OFL-Raleway.txt`
y `OFL-SourceSans3.txt`.
