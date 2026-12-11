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
      {id:'bank-income',type:'income',amount:100,date:months[3],categoryId:'inc_salary',categoryName:'Salary',notes:'Demo bank deposit',paymentMethod:'UPI',bankAccount:'Demo Bank',createdAt:months[3]},
      {id:'wallet-expense',type:'expense',amount:10,date:months[3],categoryId:'exp_food',categoryName:'Food',notes:'Wallet only purchase',paymentMethod:'Wallet',walletName:'PhonePe Wallet',createdAt:months[3]},
      {id:'sbm',type:'expense',amount:345,date:months[3],categoryId:'exp_food',categoryName:'Food',notes:'SBM only purchase',paymentMethod:'Credit Card',creditCardName:'SBM Rupay Credit Card',createdAt:months[3]},
      {id:'utkarsh',type:'expense',amount:567,date:months[3],categoryId:'exp_shopping',categoryName:'Shopping',notes:'Utkarsh only purchase',paymentMethod:'Credit Card',creditCardName:'Utkarsh Wish Credit Card',createdAt:months[3]}
    );
    localStorage.setItem('money_tracker_v1_data',JSON.stringify({transactions,loans:[],customCategories:[],accounts:[{id:"bank1",name:"Demo Bank",type:"bank",openingBalance:5000,isPrimary:true},{id:"bank-canara",name:"Canara Bank - 4184",type:"bank",openingBalance:0},{id:"wallet1",name:"PhonePe Wallet",type:"wallet",openingBalance:250},{id:"card1",name:"SBM Rupay Credit Card",type:"credit_card",openingBalance:1200,creditLimit:10000},{id:"card2",name:"Utkarsh Wish Credit Card",type:"credit_card",openingBalance:500,creditLimit:20000}],privacyMasked:false}));
  });
  await page.goto('http://money-tracker.test/');
  await page.getByRole('button',{name:'Total balance, tap to view credit card usage'}).waitFor();
  await page.locator('.balance-slide[data-active="true"] .lux-balance').waitFor();
  const cashflow = page.getByRole('region',{name:'Cash flow'});
  await cashflow.getByText('Money in',{exact:true}).waitFor();
  await cashflow.getByText('Money out',{exact:true}).waitFor();
  const monthLabel = await page.evaluate(()=>new Intl.DateTimeFormat('en-IN',{month:'long',year:'numeric'}).format(new Date()));
  await cashflow.getByText(monthLabel,{exact:true}).waitFor();
  if(await page.locator('.lux-chart, .lux-chart-caption, .lux-hidden-chart').count()) throw new Error('Old cash flow chart or note still exists');
  if(await page.getByText('Where your money is',{exact:true}).count()) throw new Error('Removed assets section still exists');
  if(!await cashflow.evaluate(el=>el.nextElementSibling?.querySelector('h2')?.textContent==='Recent Transactions')) throw new Error('Recent Transactions must directly follow cash flow');
  const palette = await page.evaluate(()=>{
    const shell=getComputedStyle(document.querySelector('.lux-shell'));
    const dock=getComputedStyle(document.querySelector('.lux-dock'));
    const panel=getComputedStyle(document.querySelector('.lux-panel'));
    const income=getComputedStyle(document.querySelector('.lux-flow-stats>div:first-child strong'));
    const expense=getComputedStyle(document.querySelector('.lux-flow-stats>div:last-child strong'));
    const accent=getComputedStyle(document.body,'::after');
    return {page:shell.backgroundImage,dock:dock.backgroundColor,panel:panel.backgroundImage,spacing:panel.backgroundSize,
      ink:shell.color,income:income.color,expense:expense.color,accent:accent.backgroundColor};
  });
  if (!palette.page.includes('radial-gradient') || !palette.page.includes('235, 246, 255') || !palette.panel.includes('radial-gradient') || !palette.spacing.includes('20px 20px')) throw new Error('Sky dotted surfaces missing');
  if (palette.dock!=='rgba(255, 255, 255, 0.94)' || palette.ink!=='rgb(8, 47, 73)' || palette.accent!=='rgb(0, 168, 204)' || palette.income!=='rgb(5, 150, 105)' || palette.expense!=='rgb(225, 29, 72)') throw new Error('Unexpected theme colours: '+JSON.stringify(palette));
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
  await page.locator('.balance-slide[data-active="true"]').getByText('Rupay Credit Card',{exact:true}).waitFor();
  await swipe(false);
  await page.locator('.balance-slide[data-active="true"]').getByText('CREDIT CARD USAGE',{exact:true}).waitFor();
  await page.getByRole('button',{name:'Previous card',exact:true}).click();
  await page.getByRole('button',{name:'Total balance, tap to view credit card usage'}).waitFor();
  await page.getByRole('button',{name:'Hide amounts'}).click();
  if (await cashflow.locator('strong').allTextContents().then(values=>values.some(value=>value!=='₹••••••'))) throw new Error('Cash flow amounts exposed in privacy mode');
  await page.getByRole('button',{name:'Show amounts'}).click();
  await page.getByRole('button',{name:'Income',exact:true}).click();
  await page.getByRole('heading',{name:'Add Income'}).waitFor();
  const entry=page.locator('form').filter({has:page.getByPlaceholder('0.00')});
  if(await entry.getByRole('button',{name:'Expense',exact:true}).count() || await entry.getByRole('button',{name:'Income',exact:true}).count()) throw new Error('Entry switcher remains');
  await entry.locator('select').first().selectOption('UPI');
  await entry.getByText('CREDITED TO • BANK',{exact:true}).waitFor();
  await entry.locator('select').nth(1).selectOption('Demo Bank');
  if(await entry.getByText('UPI APPS',{exact:true}).count()) throw new Error('Income UPI apps remain');
  await page.screenshot({path:output+'/02-income.png'});
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'Expense',exact:true}).click();
  await page.getByRole('heading',{name:'Add Expense'}).waitFor();
  if(await entry.getByRole('button',{name:'Income',exact:true}).count() || await entry.getByRole('button',{name:'Expense',exact:true}).count()) throw new Error('Expense switcher remains');
  await entry.locator('select').first().selectOption('UPI');
  await entry.locator('select').nth(1).selectOption('Demo Bank');
  if(await entry.getByText('UPI APPS',{exact:true}).count() || await entry.locator('select').count()!==2) throw new Error('Expense UPI apps remain');
  await entry.locator('select').first().selectOption('Wallet');
  await entry.locator('select').nth(1).selectOption('PhonePe Wallet');
  await entry.locator('select').first().selectOption('Credit Card');
  await entry.locator('select').nth(1).selectOption('SBM Rupay Credit Card');
  if(await entry.locator('select').count()!==2) throw new Error('Card UPI apps remain');
  await page.getByRole('button',{name:'Back',exact:true}).click();
  await page.getByRole('button',{name:'Accounts',exact:true}).click();
  await page.getByRole('heading',{name:'Accounts',exact:true}).waitFor();
  const accountPage=page.locator('.premium-overlay').filter({has:page.getByRole('heading',{name:'Accounts',exact:true})});
  const canara = accountPage.getByRole('button',{name:'View Canara Bank balance',exact:true});
  await canara.waitFor();
  if (await accountPage.getByText('Canara Bank - 4184',{exact:true}).count()) throw new Error('Bank suffix remains visible');
  await canara.locator('img').waitFor();
  await canara.locator('img').evaluate(img=>img.decode());
  await page.getByRole('button',{name:'View Demo Bank balance'}).click();
  await page.getByText('₹5,100.00',{exact:true}).waitFor();
  await page.getByRole('button',{name:'View transactions',exact:true}).click();
  await accountPage.getByText(/Demo bank deposit/).waitFor();
  if(await accountPage.getByText(/Wallet only purchase/).count()) throw new Error('Wrong account transaction');
  await page.getByRole('button',{name:'Update balance',exact:true}).click();
  await page.getByRole('spinbutton',{name:'Demo Bank current balance'}).fill('5200');
  await page.getByRole('button',{name:'Save Demo Bank'}).click();
  await page.getByText('₹5,200.00',{exact:true}).waitFor();
  await page.getByRole('button',{name:'View PhonePe Wallet balance'}).click();
  await page.getByText('₹240.00',{exact:true}).waitFor();
  await page.getByRole('button',{name:'View transactions',exact:true}).click();
  await accountPage.getByText(/Wallet only purchase/).waitFor();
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

  // EMI-only running loan: cancel first, then confirm; no disbursement transaction.
  await page.setViewportSize({width:390,height:844});
  const beforeLoans=await page.evaluate(()=>JSON.parse(localStorage.getItem('money_tracker_v1_data')).transactions.length);
  await page.getByRole('button',{name:'Loan',exact:true}).click();
  await page.getByRole('heading',{name:'Add Loan',exact:true}).waitFor();
  if(await page.getByRole('button',{name:'Existing / Running Loan',exact:true}).count()) throw new Error('Old loan switcher still present');
  const due=await page.evaluate(()=>{const d=new Date();d.setDate(d.getDate()+15);return d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');});
  await page.getByRole('spinbutton',{name:'Monthly EMI',exact:true}).fill('1800');
  await page.getByLabel('First EMI Date').fill(due);
  await page.getByRole('button',{name:'Save Loan & Schedule',exact:true}).click();
  const confirm=page.getByRole('dialog',{name:'Add running loan?'});
  await confirm.waitFor();
  await confirm.getByRole('button',{name:'Cancel',exact:true}).click();
  await page.getByRole('heading',{name:'Add Loan',exact:true}).waitFor();
  await page.getByRole('button',{name:'Save Loan & Schedule',exact:true}).click();
  await confirm.getByRole('button',{name:'Add anyway'}).click();
  await page.getByRole('button',{name:'Close schedule'}).waitFor();
  await page.getByText(/Due in 15 days/).last().waitFor();
  await page.getByRole('button',{name:'Close schedule'}).click();
  await page.getByRole('heading',{name:'EMI Manager'}).waitFor();
  await page.getByText(/Upcoming · Due in 15 days/).waitFor();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('money_tracker_v1_data')).loans.length===1);
  const afterLoan=await page.evaluate(()=>JSON.parse(localStorage.getItem('money_tracker_v1_data')));
  if(afterLoan.transactions.length!==beforeLoans || afterLoan.loans[0].mode!=='existing' || afterLoan.loans[0].installments.length!==1 || afterLoan.loans[0].receivedAmount!==0) throw new Error('Running loan incorrectly changed cash ledger');
  await page.getByRole('button',{name:'History',exact:true}).click();
  await page.getByRole('button',{name:'Loans',exact:true}).click();
  await page.getByRole('region',{name:'Loan history'}).getByText('Running Loan',{exact:true}).waitFor();
  await page.getByRole('region',{name:'Loan history'}).getByText(/Due in 15 days/).waitFor();
  await page.getByRole('button',{name:'Home',exact:true}).click();

  // Complete new loan still credits the selected receipt account exactly once.
  await page.getByRole('button',{name:'Loan',exact:true}).click();
  await page.getByRole('heading',{name:'Add Loan',exact:true}).waitFor();
  await page.getByPlaceholder('e.g., HDFC Personal Loan, Navi, Bike EMI').fill('Test new loan');
  await page.getByRole('spinbutton',{name:'Loan Amount',exact:true}).fill('2000');
  await page.getByRole('spinbutton',{name:'Received Amount',exact:true}).fill('2000');
  await page.locator('form select').first().selectOption('Cash');
  await page.getByRole('spinbutton',{name:'Monthly EMI',exact:true}).fill('2100');
  await page.getByLabel('First EMI Date').fill(due);
  await page.getByRole('button',{name:'Save Loan & Schedule',exact:true}).click();
  await page.getByRole('button',{name:'Close schedule'}).waitFor();
  await page.getByRole('button',{name:'Close schedule'}).click();
  await page.waitForFunction(()=>JSON.parse(localStorage.getItem('money_tracker_v1_data')).loans.length===2);
  const newLoanState=await page.evaluate(()=>JSON.parse(localStorage.getItem('money_tracker_v1_data')));
  if(newLoanState.transactions.length!==beforeLoans+1 || newLoanState.loans[0].mode!=='new' || newLoanState.transactions[0].type!=='loan_received' || newLoanState.transactions[0].amount!==2000) throw new Error('New loan credit regression');
  await page.getByRole('button',{name:'Home',exact:true}).click();

  // Simulate Android native bridge credentials without asking for actual credentials.
  await page.addInitScript(()=>{
    window.androidBridge={};
    window.__authCount=0;
    window.Capacitor={
      PluginHeaders:[
        {name:'AppLock',methods:['getDeviceLockAvailability','authenticateDeviceLock','encryptFinanceData','decryptFinanceData','getSecureValue','setSecureValue','removeSecureValue'].map(name=>({name,rtype:'promise'}))},
        {name:'StatusBar',methods:['setOverlaysWebView','setBackgroundColor','setStyle'].map(name=>({name,rtype:'promise'}))},
        {name:'App',methods:['addListener','removeListener'].map(name=>({name,rtype:'callback'}))}
      ],
      nativePromise:async(plugin,method,options)=>{
        if(method==='getDeviceLockAvailability')return {available:true};
        if(method==='authenticateDeviceLock'){window.__authCount++;return new Promise(resolve=>{window.__resolveAuth=()=>resolve({ok:true});});}
        if(method==='encryptFinanceData')return {ciphertext:options.plaintext};
        if(method==='decryptFinanceData')return {plaintext:options.ciphertext};
        if(method==='getSecureValue')return {value:''};
        return {};
      },
      nativeCallback:()=>Promise.resolve('mock-listener')
    };
  });
  await page.reload();
  await page.getByRole('heading',{name:'Unlock Money Tracker'}).waitFor();
  await page.waitForFunction(()=>window.__authCount===1&&typeof window.__resolveAuth==='function');
  await page.evaluate(()=>window.__resolveAuth());
  await page.getByRole('button',{name:'Total balance, tap to view credit card usage'}).waitFor();
  await page.evaluate(()=>{
    Object.defineProperty(document,'visibilityState',{configurable:true,value:'hidden'});
    document.dispatchEvent(new Event('visibilitychange'));
    Object.defineProperty(document,'visibilityState',{configurable:true,value:'visible'});
    document.dispatchEvent(new Event('visibilitychange'));
  });
  await page.waitForTimeout(200);
  if(await page.getByRole('heading',{name:'Unlock Money Tracker'}).count() || await page.evaluate(()=>window.__authCount)!==1) throw new Error('Resume unexpectedly locks app');
  await page.reload();
  await page.getByRole('heading',{name:'Unlock Money Tracker'}).waitFor();
  await page.waitForFunction(()=>window.__authCount===1);
  if (errors.length) throw new Error(errors.join('\n'));
  console.log('Mobile UI smoke checks passed; synthetic-data screenshots created.');
} finally { await browser.close(); }
