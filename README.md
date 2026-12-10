# @zars/ui

Kumpulan komponen UI untuk React. Bisa dipakai di proyek JavaScript maupun TypeScript (tipe sudah disertakan).

## Komponen

- [x] DataTable (sorting + pagination)
- [ ] Button, Input, Select, Checkbox
- [ ] Form
- [ ] Calendar / DatePicker
- [ ] Chart

## Instalasi

Butuh React 17 atau lebih baru.

**Dari GitHub** (repo private, mesin harus sudah login GitHub):

```bash
npm install github:Zarriq22/zars-ui
```

**Dari file tarball** (hasil `npm pack`):

```bash
npm install ../zars-ui/zars-ui-0.1.0.tgz
```

**Dari npm** (kalau sudah dipublish):

```bash
npm install @zars/ui
```

## Pemakaian

Import CSS sekali saja di entry aplikasi (misal `main.tsx` atau `_app.tsx`):

```ts
import '@zars/ui/styles.css'
```

### DataTable (TypeScript)

```tsx
import { DataTable, type ColumnDef } from '@zars/ui'

type Row = { name: string; amount: number }

const data: Row[] = [
  { name: 'Andi', amount: 1200 },
  { name: 'Budi', amount: 800 },
  { name: 'Citra', amount: 2500 },
]

const columns: ColumnDef<Row>[] = [
  { accessorKey: 'name', header: 'Nama' },
  { accessorKey: 'amount', header: 'Jumlah' },
]

export default function App() {
  return <DataTable data={data} columns={columns} pageSize={10} />
}
```

### DataTable (JavaScript)

```jsx
import { DataTable } from '@zars/ui'

const columns = [
  { accessorKey: 'name', header: 'Nama' },
  { accessorKey: 'amount', header: 'Jumlah' },
]

export default function App() {
  return <DataTable data={rows} columns={columns} />
}
```

### Props DataTable

| Prop       | Tipe           | Default | Keterangan                                   |
| ---------- | -------------- | ------- | -------------------------------------------- |
| `data`     | `T[]`          | -       | Data baris.                                  |
| `columns`  | `ColumnDef<T>[]` | -     | Definisi kolom (format TanStack Table v8).   |
| `pageSize` | `number`       | `10`    | Jumlah baris per halaman.                    |

Kolom dengan tampilan kustom:

```tsx
const columns: ColumnDef<Row>[] = [
  { accessorKey: 'name', header: 'Nama' },
  {
    accessorKey: 'amount',
    header: 'Jumlah',
    cell: (info) => `Rp ${info.getValue<number>().toLocaleString('id-ID')}`,
  },
]
```

### Import per komponen

Selain dari entry utama, tiap komponen punya pintu sendiri:

```ts
import { DataTable } from '@zars/ui/data-table'
```

## Tema

Semua komponen memakai CSS variables. Ubah tampilan dengan menimpa variable di CSS aplikasi kamu (setelah import `styles.css`):

```css
:root {
  --ui-accent: #0f766e;
  --ui-radius: 8px;
  --ui-border: #d1d5db;
}
```

Variable yang tersedia:

| Variable             | Fungsi                    |
| -------------------- | ------------------------- |
| `--ui-accent`        | Warna utama               |
| `--ui-text`          | Warna teks                |
| `--ui-surface`       | Latar komponen            |
| `--ui-surface-muted` | Latar header/area sekunder |
| `--ui-border`        | Warna garis               |
| `--ui-radius`        | Lengkung sudut            |
| `--ui-space`         | Satuan jarak dasar        |
| `--ui-font`          | Font                      |

Semua class komponen berawalan `ui-` (misal `ui-table`) supaya tidak bentrok dengan CSS aplikasi.

## Pengembangan

```bash
npm install
npm run build      # hasil di folder dist/
```

Tambah komponen baru:

```bash
npm run new -- select
```

Perintah ini membuat `src/components/select/` (komponen, CSS, `index.ts`) dan menambahkan export-nya ke `src/index.ts`. Setelah itu jalankan `npm run build`.

Struktur folder:

```
src/
  styles/tokens.css        # CSS variables tema
  components/
    data-table/
      DataTable.tsx
      data-table.css
      index.ts
  index.ts                 # kumpulan export
scripts/
  build-css.mjs            # gabungkan semua CSS jadi dist/styles.css
  new-component.mjs        # generator komponen
```

Tes di aplikasi lain tanpa publish:

```bash
npm run build
npm pack
# di aplikasi tes:
npm install ../zars-ui/zars-ui-0.1.0.tgz
```

## Lisensi

UNLICENSED. Seluruh hak cipta dipegang pemilik repo.
