import Papa from "papaparse";

/**
 * Reading an uploaded CSV.
 *
 * The parsing itself is Papa Parse's. What matters for an import is the long
 * tail — a file exported from Excel in a locale where the list separator is a
 * semicolon, a byte order mark in front of the header, a quoted field with a
 * newline in it — and that tail is exactly what a parser earns its keep on.
 *
 * Two properties this module guarantees on top of it:
 *
 * - It never throws. The file comes from a stranger, and an exception on line
 *   4000 would turn "four bad rows" into a failed import with no explanation.
 *   Papa reports malformed input rather than raising, and rows it could not
 *   make sense of arrive here as rows, to be reported as bad ones.
 * - Fields and column names are trimmed, and column names lowercased, so a
 *   header written `Email , FirstName` addresses the same columns as `email,firstname`.
 */

export interface CsvTable {
  /** Column names, lowercased and trimmed, in the order the file declares them. */
  readonly header: ReadonlyArray<string>;
  /** Data rows only — the header is not one of them. */
  readonly rows: ReadonlyArray<ReadonlyArray<string>>;
}

/**
 * Reads the text as a table. A file with no header row — or none at all —
 * produces an empty header and no rows.
 *
 * The delimiter is not configured: Papa infers it per file from the candidates
 * below, which is what lets a comma-separated export and a semicolon-separated
 * one both work without asking the person which they have.
 */
export const parseCsv = (text: string): CsvTable => {
  const { data } = Papa.parse<ReadonlyArray<string>>(text, {
    // `greedy` also drops lines that hold nothing but delimiters, which is what
    // a spreadsheet leaves behind under the last row of data
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", ";", "\t", "|"],
  });

  const [headerRow, ...rows] = data.map((row) => row.map((field) => field.trim()));

  if (headerRow === undefined) {
    return { header: [], rows: [] };
  }

  return {
    // A byte order mark would otherwise ride along on the first column name and
    // make `email` unfindable — Excel writes one on every export.
    header: headerRow.map((column, index) =>
      (index === 0 ? column.replace(/^﻿/, "") : column).toLowerCase(),
    ),
    rows,
  };
};

/**
 * Reads one row by column name, so the file may order its columns however it
 * likes and carry extra ones this import does not use.
 */
export const columnReader = (header: ReadonlyArray<string>) => {
  const positions = new Map(header.map((column, index) => [column, index]));

  return (row: ReadonlyArray<string>, column: string): string | undefined => {
    const position = positions.get(column);

    return position === undefined ? undefined : row[position];
  };
};

export const hasColumn = (header: ReadonlyArray<string>, column: string): boolean =>
  header.includes(column);
