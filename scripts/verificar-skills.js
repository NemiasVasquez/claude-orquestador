// Estructura de las skills: frontmatter válido, y ningún enlace o ruta citada que no exista. Sale con 1 si algo falla.
const fs = require("fs"), path = require("path");
const RAIZ = path.join(__dirname, ".."), fallas = [];
const existe = (...p) => fs.existsSync(path.join(...p));
const mds = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.name === ".git" || e.name === "node_modules" ? [] : e.isDirectory() ? mds(path.join(d, e.name)) : e.name.endsWith(".md") ? [path.join(d, e.name)] : []);

const skills = fs.readdirSync(path.join(RAIZ, "skills"), { withFileTypes: true }).filter((e) => e.isDirectory()).map((e) => e.name);
const indice = fs.readFileSync(path.join(RAIZ, "skills/README.md"), "utf8");
for (const [dir, nombre] of [[RAIZ, "orquestar-agentes"], ...skills.map((s) => [path.join(RAIZ, "skills", s), s])]) {
  if (!existe(dir, "SKILL.md")) { fallas.push(`${nombre}: falta SKILL.md`); continue; }
  const cab = fs.readFileSync(path.join(dir, "SKILL.md"), "utf8").match(/^---\r?\n([\s\S]*?)\r?\n---/)?.[1];
  const valor = (k) => cab?.match(new RegExp(`^${k}: *(.+)$`, "m"))?.[1].trim();
  if (valor("name") !== nombre) fallas.push(`${nombre}: "name" no coincide con la carpeta`);
  const d = valor("description");
  if (!d) fallas.push(`${nombre}: falta "description"`);
  else {
    // Más de 1024 caracteres no se admite; un ": " sin comillas rompe el YAML y la skill no carga.
    if (d.length > 1024) fallas.push(`${nombre}: "description" de ${d.length} caracteres (máximo 1024)`);
    if (!/^["']/.test(d) && /: /.test(d)) fallas.push(`${nombre}: "description" con ": " va entre comillas`);
  }
  if (dir !== RAIZ && !indice.includes(`(${nombre}/SKILL.md)`)) fallas.push(`${nombre}: no está en skills/README.md`);
}
for (const f of mds(RAIZ)) {
  const texto = fs.readFileSync(f, "utf8"), rel = path.relative(RAIZ, f).replace(/\\/g, "/");
  if (rel.startsWith("plantillas/skill/")) continue;
  for (const [, l] of texto.matchAll(/\]\((?!https?:|#|mailto:)([^)#\s]+)/g))
    if (!existe(path.dirname(f), l)) fallas.push(`${rel}: enlace roto ${l}`);
  // Rutas citadas entre comillas invertidas: dentro de su skill, del repo, o con el nombre de otra skill delante.
  const propia = rel.match(/^skills\/([^/]+)\//)?.[1];
  for (const [, l] of texto.matchAll(/`(?:python -I )?((?:[\w-]+\/)?(?:referencias|plantillas|scripts)\/[\w./-]+\.\w+)/g))
    if (!existe(RAIZ, l) && !existe(RAIZ, "skills", l) && !(propia && existe(RAIZ, "skills", propia, l))) fallas.push(`${rel}: no existe ${l}`);
}
fallas.forEach((x) => console.error(x));
process.exit(fallas.length ? 1 : 0);
