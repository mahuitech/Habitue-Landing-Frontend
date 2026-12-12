import test from "node:test";
import assert from "node:assert/strict";
import { validateRegistration, registrationRequest } from "../src/features/membership/validation.ts";

const valid = { name: "María", phone: "+34612345678", birthdayDay: "", birthdayMonth: "", acceptedTerms: true, acceptedMarketing: false };

test("marketing is optional and an omitted birthday stays null", () => {
  assert.deepEqual(validateRegistration(valid), {});
  const request = registrationRequest(valid, { termsVersion: "v1", marketingVersion: "v2" });
  assert.equal(request.birthday, null);
  assert.deepEqual(request.consents[1], { purpose: "MARKETING", textVersion: "v2", accepted: false });
});
test("terms are required independently from marketing", () => {
  assert.ok(validateRegistration({ ...valid, acceptedTerms: false, acceptedMarketing: true }).acceptedTerms);
});
test("rejects impossible and incomplete birthdays, supports leap day without a year", () => {
  for (const [day, month] of [["31", "4"], ["30", "2"], ["1", ""], ["", "6"], ["1", "13"]]) {
    assert.ok(validateRegistration({ ...valid, birthdayDay: day, birthdayMonth: month }).birthday);
  }
  assert.deepEqual(validateRegistration({ ...valid, birthdayDay: "29", birthdayMonth: "2" }), {});
});
test("rejects emails and invalid phone numbers, and always sends a normalized PHONE contact", () => {
  for (const phone of ["", "maria@example.com", "123", "612345678", "+34abc12345678", "+1234567890123456"]) {
    assert.ok(validateRegistration({ ...valid, phone }).phone);
  }
  const versions = { termsVersion: "v1", marketingVersion: "v1" };
  assert.deepEqual(registrationRequest({ ...valid, phone: "+34 612 345 678" }, versions).contact, { type: "PHONE", value: "+34612345678" });
});
test("does not serialize an invalid registration", () => {
  assert.throws(() => registrationRequest({ ...valid, acceptedTerms: false }, { termsVersion: "v1", marketingVersion: "v1" }));
});
