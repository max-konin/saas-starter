import { assert, describe, it } from "@effect/vitest";
import { Arbitrary, Schema } from "effect";
import { columnReader, hasColumn, parseCsv } from "./csv.ts";

describe("parseCsv", () => {
  it("reads a header and its rows", () => {
    const table = parseCsv("email,firstName\nada@x.dev,Ada\ngrace@x.dev,Grace");

    assert.deepStrictEqual(table.header, ["email", "firstname"]);
    assert.deepStrictEqual(table.rows, [
      ["ada@x.dev", "Ada"],
      ["grace@x.dev", "Grace"],
    ]);
  });

  it("keeps commas and quotes inside a quoted field", () => {
    const table = parseCsv('email,company\nada@x.dev,"Lovelace, Babbage & Co"');

    assert.deepStrictEqual(table.rows[0], ["ada@x.dev", "Lovelace, Babbage & Co"]);
  });

  it("reads a doubled quote as one literal quote", () => {
    const table = parseCsv('email,company\nada@x.dev,"The ""Analytical"" Engine"');

    assert.deepStrictEqual(table.rows[0], ["ada@x.dev", 'The "Analytical" Engine']);
  });

  it("keeps a newline that sits inside a quoted field", () => {
    const table = parseCsv('email,company\nada@x.dev,"Engines\nLtd"');

    assert.lengthOf(table.rows, 1);
    assert.deepStrictEqual(table.rows[0], ["ada@x.dev", "Engines\nLtd"]);
  });

  it("accepts CRLF line endings", () => {
    const table = parseCsv("email\r\nada@x.dev\r\ngrace@x.dev\r\n");

    assert.deepStrictEqual(table.rows, [["ada@x.dev"], ["grace@x.dev"]]);
  });

  it("trims whitespace around fields", () => {
    const table = parseCsv("email , firstName\n  ada@x.dev ,  Ada  ");

    assert.deepStrictEqual(table.header, ["email", "firstname"]);
    assert.deepStrictEqual(table.rows[0], ["ada@x.dev", "Ada"]);
  });

  it("skips blank lines rather than reporting them", () => {
    const table = parseCsv("email\n\nada@x.dev\n\n\ngrace@x.dev\n");

    assert.deepStrictEqual(table.rows, [["ada@x.dev"], ["grace@x.dev"]]);
  });

  it("reads an empty file as an empty table", () => {
    const table = parseCsv("");

    assert.deepStrictEqual(table.header, []);
    assert.deepStrictEqual(table.rows, []);
  });

  it("reads a header-only file as no rows", () => {
    const table = parseCsv("email,firstName\n");

    assert.deepStrictEqual(table.header, ["email", "firstname"]);
    assert.deepStrictEqual(table.rows, []);
  });

  it("keeps a short row short instead of failing", () => {
    const table = parseCsv("email,firstName,lastName\nada@x.dev,Ada");

    assert.deepStrictEqual(table.rows[0], ["ada@x.dev", "Ada"]);
  });

  it("does not throw on an unterminated quote", () => {
    const table = parseCsv('email,company\nada@x.dev,"never closed');

    assert.lengthOf(table.rows, 1);
  });

  // The delimiter is inferred per file. Excel writes whichever one the
  // machine's locale calls a list separator, and the person exporting the file
  // has no idea that happened — so neither variant may be refused.
  it("reads a semicolon-separated export", () => {
    const table = parseCsv("email;firstName;lastName\nada@x.dev;Ada;Lovelace");

    assert.deepStrictEqual(table.header, ["email", "firstname", "lastname"]);
    assert.deepStrictEqual(table.rows[0], ["ada@x.dev", "Ada", "Lovelace"]);
  });

  it("reads a tab-separated export", () => {
    const table = parseCsv("email\tfirstName\nada@x.dev\tAda");

    assert.deepStrictEqual(table.header, ["email", "firstname"]);
    assert.deepStrictEqual(table.rows[0], ["ada@x.dev", "Ada"]);
  });

  it("is not misled by a semicolon inside a comma-separated file", () => {
    const table = parseCsv('email,company\nada@x.dev,"Babbage; Lovelace"');

    assert.deepStrictEqual(table.header, ["email", "company"]);
    assert.deepStrictEqual(table.rows[0], ["ada@x.dev", "Babbage; Lovelace"]);
  });

  // Excel puts one in front of every export. Left in place it rides along on
  // the first column name, and `email` becomes a column the import cannot find.
  it("strips a byte order mark from the first column name", () => {
    const table = parseCsv("﻿email,firstName\nada@x.dev,Ada");

    assert.deepStrictEqual(table.header, ["email", "firstname"]);
    assert.isTrue(hasColumn(table.header, "email"));
  });
});

describe("columnReader", () => {
  it("reads by name, whatever order the file uses", () => {
    const table = parseCsv("lastName,email,firstName\nLovelace,ada@x.dev,Ada");
    const read = columnReader(table.header);
    const row = table.rows[0] ?? [];

    assert.strictEqual(read(row, "email"), "ada@x.dev");
    assert.strictEqual(read(row, "firstname"), "Ada");
    assert.strictEqual(read(row, "lastname"), "Lovelace");
  });

  it("returns undefined for a column the file does not have", () => {
    const table = parseCsv("email\nada@x.dev");
    const read = columnReader(table.header);

    assert.isUndefined(read(table.rows[0] ?? [], "company"));
  });

  it("hasColumn reports what the header declares", () => {
    const table = parseCsv("Email,Company\nada@x.dev,Engines");

    assert.isTrue(hasColumn(table.header, "email"));
    assert.isFalse(hasColumn(table.header, "firstname"));
  });
});

// Generators for the properties below. A field draws from everything a
// spreadsheet export can put in one: each delimiter the parser guesses between,
// quotes, both line breaks, padding, and some plain text.
const oneOf = (pieces: ReadonlyArray<string>) => Arbitrary.schema(Schema.Literals(pieces));

const textOf = (pieces: ReadonlyArray<string>, length: Arbitrary.ArrayOptions) =>
  Arbitrary.array(oneOf(pieces), length).pipe(Arbitrary.map((parts) => parts.join("")));

const awkward = ["a", "Z", "1", "@", " ", ",", ";", "\t", "|", '"', "\n", "\r\n"];

const field = textOf(awkward, { maxLength: 6 });

// The first column is never blank, so no row is entirely empty: those are
// skipped on purpose ("skips blank lines rather than reporting them").
const key = textOf(["a", "b", "1", "@", "."], { minLength: 1, maxLength: 6 });

const anyRows = Arbitrary.array(Arbitrary.all([key, field, field]), { minLength: 1, maxLength: 5 });

const anyFormat = Arbitrary.all({
  delimiter: oneOf([",", ";", "\t", "|"]),
  newline: oneOf(["\n", "\r\n"]),
  bom: Arbitrary.schema(Schema.Boolean),
  quoteEverything: Arbitrary.schema(Schema.Boolean),
});

type Format = typeof anyFormat extends Arbitrary.Arbitrary<infer A> ? A : never;

/** Writes a table the way a spreadsheet would: quotes only where needed, or everywhere. */
const writeCsv = (table: ReadonlyArray<ReadonlyArray<string>>, options: Format) => {
  const cell = (value: string) =>
    options.quoteEverything || /["\r\n]/.test(value) || value.includes(options.delimiter)
      ? `"${value.replaceAll('"', '""')}"`
      : value;

  const text = table.map((row) => row.map(cell).join(options.delimiter)).join(options.newline);

  return options.bom ? `﻿${text}` : text;
};

describe("parseCsv properties", () => {
  it.prop(
    "reads back any table a spreadsheet could have written",
    { rows: anyRows, format: anyFormat },
    ({ rows, format }) => {
      const table = parseCsv(writeCsv([["Email", " FirstName ", "LASTNAME"], ...rows], format));

      assert.deepStrictEqual(table.header, ["email", "firstname", "lastname"]);
      assert.deepStrictEqual(
        table.rows,
        rows.map((row) => row.map((value) => value.trim())),
      );
    },
    { arbitrary: { runs: 500 } },
  );

  it.prop(
    "never throws, whatever the file holds",
    { text: textOf([...awkward, "﻿", "\r"], { maxLength: 60 }) },
    ({ text }) => {
      parseCsv(text);
    },
    { arbitrary: { runs: 500 } },
  );
});
