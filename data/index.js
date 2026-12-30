// প্রতি সপ্তাহে শুধু offers.json বদলায়, আর একটা কপি archive/-এ যায়। নতুন মালের নাম products.json-এ যোগ হয়।
import offers from "./offers.json" with { type: "json" };
import products from "./products.json" with { type: "json" };
import stores from "./stores.json" with { type: "json" };
import mine from "./mine.json" with { type: "json" };
export { offers, products, stores, mine };
