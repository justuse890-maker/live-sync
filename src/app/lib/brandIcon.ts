const icons: Record<string, string> = {
  "swiggy": "/brands/swiggy.com.png",
  "zomato": "/brands/zomato.com.png",
  "blinkit": "/brands/blinkit.com.png",
  "jiomart": "/brands/jiomart.com.png",
  "bigbasket": "/brands/bigbasket.com.png",
  "zepto": "/brands/zeptonow.com.png",
  "uber": "/brands/uber.com.png",
  "rapido": "/brands/rapido.bike.png",
  "amazon": "/brands/amazon.in.png",
  "flipkart": "/brands/flipkart.com.png",
  "myntra": "/brands/myntra.com.png",
  "starbucks": "/brands/starbucks.in.png",
  "netflix": "/brands/netflix.com.png",
  "spotify": "/brands/spotify.com.png",
  "hdfc bank": "/brands/hdfcbank.com.png",
  "icici bank": "/brands/icicibank.com.png",
  "axis bank": "/brands/axisbank.com.png",
  "kotak mahindra bank": "/brands/kotak.com.png",
  "yes bank": "/brands/yesbank.in.png",
  "idfc first bank": "/brands/idfcfirstbank.com.png"
};
export function brandIcon(name: string) { return icons[name.trim().toLowerCase()]; }
