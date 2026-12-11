import { chromium } from 'playwright';
import { mkdir, readFile } from 'node:fs/promises';
import { resolve, extname } from 'node:path';
const output = 'ui-preview';
await mkdir(output, { recursive: true });
const browser = await chromium.launch({ headless: true });
const errors = [];
try {
  const page = await browser.newPage({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 1, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  page.on('pageerror', error => errors.push(error.message));
  await page.route('http://money-tracker.test/**', async route => {
    const pathname = new URL(route.request().url()).pathname;
    const file = resolve('dist', pathname === '/' ? 'index.html' : pathname.slice(1));
    try {
      const contentType = { '.js':'text/javascript', '.css':'text/css', '.html':'text/html', '.svg':'image/svg+xml', '.png':'image/png' }[extname(file)] || 'application/octet-stream';
      await route.fulfill({ body: await readFile(file), contentType });
    } catch { await route.fulfill({status:404,body:''}); }
  });
  await page.addInitScript(() => {
    const months = Array.from({ length: 4 }, (_, i) => {
      const d = new Date(); d.setDate(5); d.setMonth(d.getMonth() - 3 + i);
      return d.toISOString().slice(0,10);
    });
    const transactions = months.flatMap((date,i) => [
      {id:'income'+i,type:'income',amount:28000+i*4500,date,categoryId:'inc_salary',categoryName:'Salary',notes:'Monthly salary',paymentMethod:'Cash',createdAt:date},
      {id:'expense'+i,type:'expense',amount:14000+i*2100,date,categoryId:'exp_room_rent',categoryName:'Room Rent',notes:'Rent and essentials',paymentMethod:'Cash',createdAt:date},
    ]).reverse();
    localStorage.setItem('money_tracker_v1_data',JSON.stringify({transactions,loans:[],customCategories:[],privacyMasked:false}));
  });
  await page.goto('http://money-tracker.test/');
  await page.getByRole('heading',{name:'Your money.'}).waitFor();
  await page.locator('.lux-balance').waitFor();
  await page.screenshot({path:output+'/01-home.png',fullPage:true});
  await page.getByRole('button',{name:'Hide amounts'}).click();
  await page.getByText('Cashflow chart hidden by privacy mode.').waitFor();
  await page.getByRole('button',{name:'Show amounts'}).click();
  await page.getByRole('button',{name:'Income',exact:true}).click();
  await page.getByRole('heading',{name:'Add Income'}).waitFor();
  await page.screenshot({path:output+'/02-income.png'});
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'History',exact:true}).click();
  await page.getByRole('heading',{name:'History',exact:true}).waitFor();
  await page.screenshot({path:output+'/03-history.png',fullPage:true});
  await page.getByRole('button',{name:'EMI',exact:true}).click();
  await page.getByRole('heading',{name:'EMI Manager'}).waitFor();
  await page.screenshot({path:output+'/04-emi.png',fullPage:true});
  await page.getByRole('button',{name:'More',exact:true}).click();
  await page.getByRole('heading',{name:'More',exact:true}).waitFor();
  await page.screenshot({path:output+'/05-more.png',fullPage:true});
  await page.getByRole('button',{name:'Quick add transaction or loan'}).click();
  await page.getByRole('heading',{name:'Make a move'}).waitFor();
  await page.screenshot({path:output+'/06-quick-add.png'});
  await page.getByRole('button',{name:'Close quick add'}).click();
  await page.getByRole('button',{name:'Home',exact:true}).click();
  await page.setViewportSize({width:320,height:720});
  await page.getByRole('heading',{name:'Your money.'}).waitFor();
  if (await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth + 1)) throw new Error('Horizontal overflow on narrow phone');
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Mobile UI smoke checks passed; synthetic-data screenshots created.');
} finally { await browser.close(); }
