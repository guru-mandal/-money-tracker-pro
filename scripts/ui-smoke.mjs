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
    transactions.unshift(
      {id:'sbm',type:'expense',amount:345,date:months[3],categoryId:'exp_food',categoryName:'Food',notes:'SBM only purchase',paymentMethod:'Credit Card',creditCardName:'SBM Rupay Credit Card',createdAt:months[3]},
      {id:'utkarsh',type:'expense',amount:567,date:months[3],categoryId:'exp_shopping',categoryName:'Shopping',notes:'Utkarsh only purchase',paymentMethod:'Credit Card',creditCardName:'Utkarsh Wish Credit Card',createdAt:months[3]}
    );
    localStorage.setItem('money_tracker_v1_data',JSON.stringify({transactions,loans:[],customCategories:[],accounts:[{id:"bank1",name:"Demo Bank",type:"bank",openingBalance:5000,isPrimary:true},{id:"wallet1",name:"PhonePe Wallet",type:"wallet",openingBalance:250},{id:"card1",name:"SBM Rupay Credit Card",type:"credit_card",openingBalance:1200,creditLimit:10000},{id:"card2",name:"Utkarsh Wish Credit Card",type:"credit_card",openingBalance:500,creditLimit:20000}],privacyMasked:false}));
  });
  await page.goto('http://money-tracker.test/');
  await page.getByRole('button',{name:'Total balance, tap to view credit card usage'}).waitFor();
  await page.locator('.balance-slide[data-active="true"] .lux-balance').waitFor();
  await page.screenshot({path:output+'/01-home.png',fullPage:true});
  const dialog=page.getByRole('dialog');
  const closeDetails=async()=>{await dialog.getByRole('button',{name:'Close card details'}).click();await dialog.waitFor({state:'hidden'});};
  await page.getByRole('button',{name:'View account balances'}).click();
  await dialog.getByText('Demo Bank',{exact:true}).waitFor();
  await dialog.getByText('PhonePe Wallet',{exact:true}).waitFor();
  await closeDetails();
  await page.getByRole('button',{name:'Total balance, tap to view credit card usage'}).click();
  await page.locator('.balance-slide[data-active="true"]').getByText('CREDIT CARD USAGE',{exact:true}).waitFor();
  await page.screenshot({path:output+'/07-card-usage.png'});
  await page.getByRole('button',{name:'View combined credit card usage'}).click();
  await dialog.getByText('SBM Rupay Credit Card',{exact:true}).waitFor();
  await dialog.getByText('Utkarsh Wish Credit Card',{exact:true}).waitFor();
  await dialog.getByText('Total spent (recorded purchases)',{exact:true}).waitFor();
  await closeDetails();
  await page.getByRole('button',{name:'Show card 3'}).click();
  await page.getByRole('button',{name:'View SBM Rupay Credit Card transaction history'}).click();
  await dialog.getByText('SBM only purchase',{exact:true}).waitFor();
  if(await dialog.getByText('Utkarsh only purchase',{exact:true}).count()) throw new Error('Wrong card in SBM history');
  await closeDetails();
  await page.getByRole('button',{name:'Show card 4'}).click();
  await page.getByRole('button',{name:'View Utkarsh Wish Credit Card transaction history'}).click();
  await dialog.getByText('Utkarsh only purchase',{exact:true}).waitFor();
  if(await dialog.getByText('SBM only purchase',{exact:true}).count()) throw new Error('Wrong card in Utkarsh history');
  await closeDetails();
  await page.getByRole('button',{name:'Show card 2'}).click();
  await page.emulateMedia({reducedMotion:'no-preference'});
  const settle = async () => {
    await page.waitForFunction(() => {
      const active = document.querySelector('.balance-slide[data-active="true"]');
      const viewport = document.querySelector('.balance-viewport');
      return active && viewport && Math.abs(active.getBoundingClientRect().left - viewport.getBoundingClientRect().left) < 1;
    });
  };
  if (await page.locator('.balance-track').evaluate(el=>parseFloat(getComputedStyle(el).transitionDuration)) <= 0) throw new Error('Swipe animation is disabled');
  const client = await page.context().newCDPSession(page);
  const swipe = async (left) => {
    await settle();
    const box = await page.locator('.balance-slide[data-active="true"]').boundingBox();
    const x = box.x + box.width * (left ? .8 : .2), y = box.y + box.height / 2;
    await client.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]});
    for(let i=1;i<=5;i++) await client.send('Input.dispatchTouchEvent',{type:'touchMove',touchPoints:[{x:x+(left?-1:1)*box.width*.6*i/5,y}]});
    await page.locator('.balance-track.dragging').waitFor();
    await client.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]});
  };
  await swipe(true);
  await page.locator('.balance-slide[data-active="true"]').getByText('Individual card',{exact:true}).waitFor();
  await swipe(false);
  await page.locator('.balance-slide[data-active="true"]').getByText('CREDIT CARD USAGE',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Previous card',exact:true}).click();
  await page.getByRole('button',{name:'Total balance, tap to view credit card usage'}).waitFor();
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
  await page.getByRole('button',{name:'Total balance, tap to view credit card usage'}).waitFor();
  if (await page.evaluate(()=>document.documentElement.scrollWidth > innerWidth + 1)) throw new Error('Horizontal overflow on narrow phone');
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Mobile UI smoke checks passed; synthetic-data screenshots created.');
} finally { await browser.close(); }
