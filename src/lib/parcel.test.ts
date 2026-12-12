import { expect, test } from "vitest";
import { parcel, postage } from "./parcel";

test("one mailer per mixed parcel, with measured weights preferred", () => {
  expect(parcel([{qty:2, grams:null, price:999}, {qty:1, grams:14, price:1499}]))
    .toEqual({subtotal:3497, grams:44, estimated:true});
  expect(parcel([{qty:3, grams:12, price:999}]).grams).toBe(36);
});
test("inclusive bands, no extrapolation or invented rates", () => {
  const service = {from:150, bands:[{maxGrams:20, amount:150}, {maxGrams:50, amount:200}]};
  expect(postage(service,20)).toBe(150);
  expect(postage(service,21)).toBe(200);
  expect(postage(service,51)).toBeNull();
  expect(postage({from:null},10)).toBeNull();
});
