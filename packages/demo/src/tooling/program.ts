/* `ts.createProgram`, with the parsing shared between the programs of one run.

   The generator and its tests build dozens of programs over the same `lib.d.ts`,
   React types and package sources, and parsing and binding them is most of
   each. A parsed file is handed on only while its text is still the one on disk,
   and only between programs that would parse it alike. */

import ts from "typescript";

const parsed = new Map<string, ts.SourceFile>();

export function createProgram(files: readonly string[], options: ts.CompilerOptions): ts.Program {
  const host = ts.createCompilerHost(options);
  const parse = host.getSourceFile.bind(host);
  host.getSourceFile = (fileName, version, ...rest) => {
    const key = `${options.jsx}|${options.moduleDetection}|${JSON.stringify(version)}|${fileName}`;
    const known = parsed.get(key);
    if (known !== undefined && known.text === host.readFile(fileName)) return known;
    const file = parse(fileName, version, ...rest);
    if (file !== undefined) parsed.set(key, file);
    return file;
  };
  return ts.createProgram(files, options, host);
}
