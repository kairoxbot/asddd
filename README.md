# EXAGONAL.SPACE

Sin backend. Sin base de datos. Sin pausing. Cero dependencias externas.

Los archivos viven en **GitHub Releases**. El sitio vive en **Vercel**. Nada más.

---

## Setup

### 1. GitHub

Creá un repo nuevo en github.com y subí estos archivos:

```bash
git init
git add .
git commit -m "init: exagonal.space"
git branch -M main
git remote add origin https://github.com/TUUSUARIO/TUREPO.git
git push -u origin main
```

### 2. Vercel

1. Entrá a [vercel.com](https://vercel.com) → Add New → Project
2. Importá el repo de GitHub
3. No toques nada en la config — Vercel detecta que es estático
4. Deploy

Listo. Cada `git push` a `main` redeploya automático.

---

## Agregar un archivo para descarga

1. En tu repo de GitHub → **Releases** → **New Release**
2. Poné un tag (ej: `v1.0`) y un título
3. Arrastrá el archivo a la sección de assets
4. Publicá el release y copiá la URL directa del archivo adjunto
5. Abrí `index.html` y buscá el array `FILES` cerca del inicio del script
6. Agregá una entrada:

```js
const FILES = [
  {
    name: 'nombre-del-build',
    desc: 'Descripción breve.',
    url:  'https://github.com/TUUSUARIO/TUREPO/releases/download/v1.0/archivo.zip',
    size: '2.4 MB',
    type: 'ZIP',
  },
];
```

7. `git add . && git commit -m "add: nombre-del-build" && git push`

Vercel redeploya en ~20 segundos. El archivo queda disponible.

---

## Estructura

```
├── index.html    — todo el sitio + array FILES editable
├── vercel.json   — config de Vercel
├── .gitignore
└── README.md
```
