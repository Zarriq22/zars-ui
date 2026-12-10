import { appendFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";

const kebab = process.argv[2];
if (!kebab) {
  console.error(
    "Pakai: npm run new -- <nama-kebab>   (contoh: select, date-picker)",
  );
  process.exit(1);
}
const pascal = kebab
  .split("-")
  .map((s) => s[0].toUpperCase() + s.slice(1))
  .join("");
const dir = `src/components/${kebab}`;
if (existsSync(dir)) {
  console.error(`${dir} sudah ada`);
  process.exit(1);
}

mkdirSync(dir, { recursive: true });

writeFileSync(
  `${dir}/${pascal}.tsx`,
  `import type { ReactNode } from 'react'

export interface ${pascal}Props {
  className?: string
  children?: ReactNode
}

export function ${pascal}({ className, children }: ${pascal}Props) {
  return (
    <div className={['ui-${kebab}', className].filter(Boolean).join(' ')}>
      {children}
    </div>
  )
}
`,
);
writeFileSync(`${dir}/${kebab}.css`, `.ui-${kebab} {\n}\n`);
writeFileSync(
  `${dir}/index.ts`,
  `export { ${pascal} } from './${pascal}.js'\nexport type { ${pascal}Props } from './${pascal}.js'\n`,
);
appendFileSync(
  "src/index.ts",
  `export * from './components/${kebab}/index.js'\n`,
);

console.log(`Komponen ${pascal} dibuat di ${dir}`);
