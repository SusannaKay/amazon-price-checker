# Amazon Price Checker

A Google Chrome extension that tells you, while you're looking at a product on Amazon, whether today's price is **higher or lower than usual**.

A small coloured box appears in the bottom-right corner of the page:

- 🟢 **All-time low** / **Below average**: a good moment to buy
- 🟡 **About average**: a normal price
- 🔴 **Above average** / **Near the highest**: wait if you can

Below the verdict you'll see the lowest, average and highest price ever recorded, plus a bar showing where today's price sits between them.

## Where the data comes from

The price history comes from [CamelCamelCamel](https://camelcamelcamel.com), a free website that has been tracking Amazon prices for years. The extension opens the product's Camel page in a background tab, reads the lowest, average and highest price, and closes the tab by itself. No account needed.

The prices used are those **sold directly by Amazon** (not by third-party sellers).

Works on Amazon Italy, Germany, France, Spain, UK, US and Canada.

## How to install it

The extension isn't on the Chrome Web Store, so you load it by hand. It takes two minutes.

1. **Download the extension folder** to your computer. If you got it from GitHub: click the green **Code** button → **Download ZIP**, then double-click the ZIP to extract it. You need the folder that contains the `manifest.json` file.
2. Open Chrome, type `chrome://extensions` in the address bar and press Enter.
3. In the top-right corner, turn on **Developer mode**.
4. Click **Load unpacked** (top left).
5. Select the folder from step 1 and confirm.
6. Done: "Amazon Price Checker" shows up in the list. Open any product on Amazon and look at the bottom-right corner.

> Don't move or delete the folder after installing: Chrome runs the extension straight from there.

## The first time: Camel's check

Sometimes CamelCamelCamel asks you to prove you're not a robot (the "Just a moment…" page). When that happens, the box on Amazon tells you:

1. Click **Take me to the Camel tab**.
2. Pass the check (usually just a tick box).
3. The tab closes by itself and the result appears on Amazon.

This only happens now and then, not for every product.

## FAQ

**Why does a Camel tab flash up for a moment?**
That's the extension reading the price history. It closes as soon as it has the data.

**The box always shows the same numbers for a product.**
Data is saved for 12 hours, so the extension doesn't reopen Camel every time.

**It says "No price history".**
CamelCamelCamel doesn't have that product yet, or doesn't track it as sold by Amazon. Click the Camel link in the box to check.

**It says "Price not found".**
There's no readable price on that Amazon page (product unavailable, used only, etc.).

**How do I update it after changing the files?**
Go to `chrome://extensions`, click the circular arrow ↻ on the "Amazon Price Checker" card, then reload the Amazon page.

**How do I remove it?**
On `chrome://extensions`, click **Remove** on the "Amazon Price Checker" card.

## How it's built (if you want to look at the code)

| File | What it does |
|---|---|
| `manifest.json` | Tells Chrome what the extension is and which sites it runs on |
| `content.js` + `content.css` | Run on Amazon: read the price and product code, show the box |
| `camel.js` | Runs on CamelCamelCamel pages: reads the lowest, average and highest price |
| `background.js` | The go-between: opens and closes the Camel tab, saves the data for 12 hours |

## Note

Released under the [MIT License](LICENSE). This is a personal project, not affiliated with Amazon or CamelCamelCamel. If Camel changes its website, reading the prices may stop working until the code is updated.
