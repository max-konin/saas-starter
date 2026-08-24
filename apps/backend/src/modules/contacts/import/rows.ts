import { ContactEmail, ContactName, CompanyName } from "@repo/contracts/contacts/inputs";
import type { ImportRowError } from "@repo/contracts/contacts/models";
import { Result, Schema } from "effect";
import type { NewContact } from "../models/Contact.ts";
import { columnReader } from "./csv.ts";

/**
 * One row of the file, checked against the same schemas the API applies to a
 * contact typed in by hand. A row that would be refused at the endpoint is
 * refused here too, and for the same stated reason.
 */
const ImportRow = Schema.Struct({
  email: ContactEmail,
  firstName: ContactName,
  lastName: ContactName,
  company: Schema.optional(CompanyName),
});

const decodeRow = Schema.decodeUnknownResult(ImportRow);

export interface ValidRow {
  readonly row: number;
  readonly contact: Omit<NewContact, "tenantId">;
}

export type RowOutcome = Result.Result<ValidRow, ImportRowError>;

/**
 * Turns a parsed row into either a contact to insert or a reason to reject it.
 *
 * The reason is one of a closed set rather than the decoder's message: these
 * strings end up on screen, and "invalid_email" is something a person can act
 * on where a schema path is not.
 */
export const readRow = (
  header: ReadonlyArray<string>,
): ((row: ReadonlyArray<string>, index: number) => RowOutcome) => {
  const read = columnReader(header);

  return (row, index) => {
    // 1-based and counting data rows only: what the person sees in a
    // spreadsheet, where the header is not row 1
    const rowNumber = index + 1;
    const email = read(row, "email")?.trim() ?? "";

    const fail = (reason: ImportRowError["reason"]): RowOutcome =>
      Result.fail({ row: rowNumber, email: email === "" ? null : email, reason });

    if (row.every((field) => field.trim() === "")) {
      return fail("bad_row");
    }

    const company = read(row, "company")?.trim();

    const decoded = decodeRow({
      email,
      firstName: read(row, "firstname")?.trim() ?? "",
      lastName: read(row, "lastname")?.trim() ?? "",
      company: company === "" ? undefined : company,
    });

    if (Result.isFailure(decoded)) {
      // Which field is at fault is worth saying, and there are only two
      // answers a person can do anything about: the address, or a missing name.
      return fail(email === "" || !email.includes("@") ? "invalid_email" : "missing_field");
    }

    return Result.succeed({
      row: rowNumber,
      contact: {
        email: decoded.success.email,
        firstName: decoded.success.firstName,
        lastName: decoded.success.lastName,
        company: decoded.success.company ?? null,
      },
    });
  };
};
