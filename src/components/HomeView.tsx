import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ArrowDownLeft, ArrowUpRight, CreditCard, Wallet, Plus, TrendingUp, ChevronRight, ChevronLeft, Landmark, Banknote, Layers3, CalendarClock, ShieldCheck, PieChart, ReceiptText, X } from 'lucide-react';
import { CategoryItem, FinanceAccount, LoanRecord, Transaction } from '../types/finance';
import { formatINR, formatMonthLabel, getCurrentMonthKey, shiftMonthKey } from '../utils/format';
import { calculateMonthlyTotals } from '../utils/financeMath';
import { TransactionCard } from './TransactionCard';

// Animate only visible values; a privacy toggle immediately removes the numeric text.
function AnimatedBalance({ amount, masked }: { amount: number; masked: boolean }) {
  const [display, setDisplay] = useState(0);
  const lastDisplay = useRef(0);
  useEffect(() => {
    if (masked || window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      lastDisplay.current = amount;
      setDisplay(amount);
      return;
    }
    let frame = 0;
    const start = performance.now();
    const from = lastDisplay.current;
    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / 650);
      lastDisplay.current = from + (amount - from) * (1 - Math.pow(1 - progress, 3));
      setDisplay(lastDisplay.current);
      if (progress < 1) frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [amount, masked]);
  return <span aria-label={formatINR(amount, masked)}>{formatINR(display, masked)}</span>;
}

interface HomeViewProps {
  totalBalance: number;
  currentMonthNet: number;
  transactions: Transaction[];
  categories: CategoryItem[];
  loans: LoanRecord[];
  accounts: FinanceAccount[];
  accountBalances: {
    cashBalance: number;
    banks: Record<string, number>;
    wallets: Record<string, number>;
    creditCards: Record<string, number>;
  };
  masked: boolean;
  onSelectTransaction: (tx: Transaction) => void;
  onOpenQuickAdd: () => void;
  onOpenIncome: () => void;
  onOpenExpense: () => void;
  onOpenLoan: () => void;
  onOpenAccounts: () => void;
  onViewAllHistory: () => void;
}

export const HomeView: React.FC<HomeViewProps> = ({
  totalBalance, currentMonthNet, transactions, categories, loans, accounts,
  accountBalances, masked, onSelectTransaction, onOpenQuickAdd, onViewAllHistory, onOpenIncome, onOpenExpense, onOpenLoan, onOpenAccounts,
}) => {
  const creditCards = useMemo(() => accounts.filter((account) => account.type === 'credit_card'), [accounts]);
  const recentTransactions = useMemo(() => transactions.slice(0, 6), [transactions]);
  const creditSummary = useMemo(() => creditCards.reduce((summary, card) => {
    const used = accountBalances.creditCards[card.name] ?? card.openingBalance ?? 0;
    const limit = card.creditLimit ?? 0;
    return { limit: summary.limit + limit, used: summary.used + used };
  }, { limit: 0, used: 0 }), [creditCards, accountBalances.creditCards]);
  const [selectedMonth, setSelectedMonth] = useState(getCurrentMonthKey);
  const months = useMemo(() => Array.from({ length: 4 }, (_, i) => {
    const key = shiftMonthKey(getCurrentMonthKey(), i - 3);
    return { key, ...calculateMonthlyTotals(transactions, key) };
  }), [transactions]);
  const month = months.find(item => item.key === selectedMonth) ?? months[months.length - 1];
  const maxFlow = Math.max(1, ...months.flatMap(item => [item.credit, item.debit]));

  const [detail, setDetail] = useState<{kind:'balance'|'usage'} | {kind:'history'; cardName:string} | null>(null);
  const detailDialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = detailDialog.current;
    if (detail && dialog && !dialog.open) dialog.showModal();
    else if (!detail && dialog?.open) dialog.close();
  }, [detail]);
  const detailTitle = detail?.kind === 'balance' ? 'Account balances' : detail?.kind === 'usage' ? 'Credit card usage details' : detail?.kind === 'history' ? detail.cardName + ' history' : '';
  const purchases = (cardName:string) => transactions.filter(tx=>tx.paymentMethod==='Credit Card' && tx.creditCardName===cardName && tx.type==='expense' && tx.categoryId!=='exp_credit_card_bill').reduce((sum,tx)=>sum+tx.amount,0);
  const cardHistory = detail?.kind === 'history' ? transactions.filter(tx => tx.paymentMethod === 'Credit Card' && tx.creditCardName === detail.cardName) : [];
  const moneyRow = (name:string, value:number) => <div key={name} className="lux-asset-row" style={{gridTemplateColumns:"minmax(0,1.3fr) minmax(0,1fr)"}}><span className="min-w-0 break-words">{name}</span><strong>{formatINR(value,masked)}</strong></div>;
  const [cardIndex, setCardIndex] = useState(0);
  const cardCount = 2 + creditCards.length;
  const currentIndex = Math.min(cardIndex, cardCount - 1);
  const [dragOffset, setDragOffset] = useState(0);
  const [dragging, setDragging] = useState(false);
  const gesture = useRef<{x:number;y:number;id:number;time:number;horizontal:boolean}|null>(null);
  const ignoreClick = useRef(0);
  const go = (delta:number) => setCardIndex(i => Math.max(0,Math.min(cardCount-1,Math.min(i,cardCount-1)+delta)));
  const endDrag = (event: React.PointerEvent<HTMLDivElement>, canceled = false) => {
    const start=gesture.current;
    if (!start || start.id !== event.pointerId) return;
    gesture.current=null;
    if (start.horizontal) {
      const dx=event.clientX-start.x;
      const elapsed=Math.max(1,performance.now()-start.time);
      ignoreClick.current=Date.now()+350;
      const threshold=Math.min(85,event.currentTarget.clientWidth*.22);
      if (!canceled && (Math.abs(dx)>threshold || (Math.abs(dx)>25 && Math.abs(dx)/elapsed>.45))) go(dx<0?1:-1);
    }
    setDragging(false);
    setDragOffset(0);
  };

  return (
    <div className="lux-dashboard">
      <div className="balance-month-row"><button className="lux-month" type="button" onClick={onViewAllHistory}><CalendarClock size={14}/>{formatMonthLabel(getCurrentMonthKey()).replace(' ','-')}<ChevronRight size={13}/></button></div>
      <section className="balance-carousel" aria-label="Balance and credit card carousel">
        <div className="balance-viewport"
          onPointerDown={e=>{if(!e.isPrimary || e.button!==0)return;gesture.current={x:e.clientX,y:e.clientY,id:e.pointerId,time:performance.now(),horizontal:false};}}
          onPointerMove={e=>{
            const start=gesture.current;if(!start||start.id!==e.pointerId)return;
            const dx=e.clientX-start.x,dy=e.clientY-start.y;
            if(!start.horizontal){
              if(Math.abs(dy)>10&&Math.abs(dy)>Math.abs(dx)){gesture.current=null;return;}
              if(Math.abs(dx)<8||Math.abs(dx)<Math.abs(dy)*1.2)return;
              start.horizontal=true;setDragging(true);
              e.currentTarget.setPointerCapture(e.pointerId);
            }
            const atEdge=(currentIndex===0&&dx>0)||(currentIndex===cardCount-1&&dx<0);
            setDragOffset(atEdge?dx*.22:Math.max(-e.currentTarget.clientWidth,Math.min(e.currentTarget.clientWidth,dx)));
          }}
          onPointerUp={e=>endDrag(e)}
          onPointerCancel={e=>endDrag(e,true)}
          onLostPointerCapture={e=>{if(e.target===e.currentTarget)endDrag(e,true);}}>
          <div className={`balance-track ${dragging?'dragging':''}`}
            style={{transform:`translate3d(calc(-${currentIndex*100}% - ${currentIndex*10}px + ${dragOffset}px),0,0)`}}>
            {Array.from({length:cardCount},(_,index)=>{
              const selectedCard=index>=2?creditCards[index-2]:null;
              const limit=selectedCard?selectedCard.creditLimit??0:creditSummary.limit;
              const used=selectedCard?accountBalances.creditCards[selectedCard.name]??selectedCard.openingBalance??0:creditSummary.used;
              const available=limit-used;
              const utilization=limit>0?Math.max(0,used/limit*100):0;
              const actionLabel=index===0?'View account balances':selectedCard?`View ${selectedCard.name} transaction history`:'View combined credit card usage';
              const ActionIcon=index===0?Layers3:selectedCard?ReceiptText:PieChart;
              return <div key={selectedCard?.id ?? (index===0?'balance':'credit-summary')}
                className={`lux-wallet-card balance-slide ${index?'credit-slide':''}`}
                data-active={index===currentIndex?'true':'false'}
                aria-hidden={index!==currentIndex}>
                <button type="button" className="block w-full text-left"
                tabIndex={index===currentIndex?0:-1}
                aria-label={index===0?'Total balance, tap to view credit card usage':`${selectedCard?.name||'Credit card usage'}, tap to view next card`}
                onClick={()=>{if(index!==currentIndex||Date.now()<ignoreClick.current)return;setCardIndex(i=>Math.min(i,cardCount-1)===cardCount-1?0:Math.min(i,cardCount-1)+1);}}
                onKeyDown={e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();go(e.key==='ArrowLeft'?-1:1);}}}>
          <div className="lux-wallet-art" aria-hidden="true"><svg viewBox="0 0 300 230" fill="none"><circle cx="220" cy="108" r="91" stroke="currentColor"/><circle cx="220" cy="108" r="69" stroke="currentColor"/><circle cx="220" cy="108" r="48" stroke="currentColor"/><path d="M93 230 300 22M120 230 300 49M147 230 300 76M174 230 300 103" stroke="currentColor"/></svg></div>
          <div  className="balance-slide-content">
            {index===0 ? <>
              <div className="lux-wallet-top"><span><Wallet size={16}/> TOTAL BALANCE</span><span aria-hidden="true" className="h-6 w-6 shrink-0"/></div>
              <p className="lux-balance tabular-nums"><AnimatedBalance amount={totalBalance} masked={masked}/></p>
              <p className="lux-wallet-note">Cash · Banks · Wallets</p>
              <div className="lux-wallet-bottom"><div><span>NET CASHFLOW THIS MONTH</span><strong>{formatINR(currentMonthNet, masked, true)}</strong></div><span className="balance-next-label">Card usage <ChevronRight size={16}/></span></div>
            </> : <>
              <div className="lux-wallet-top"><span><CreditCard size={17}/> {selectedCard ? selectedCard.name : 'CREDIT CARD USAGE'}</span><span aria-hidden="true" className="h-6 w-6 shrink-0"/></div>
              <p className="lux-wallet-note">Total credit limit</p><p className="lux-balance tabular-nums">{formatINR(limit,masked)}</p>
              <div className="credit-slide-details"><div><span>USED</span><strong>{formatINR(used,masked)}</strong></div><div><span>AVAILABLE</span><strong>{formatINR(available,masked)}</strong></div></div>
              <div className="credit-slide-meter"><span style={{width:masked?'0%':Math.min(100,utilization)+'%'}}/></div>
              <div className="credit-slide-foot"><span>{masked?'••% used':Math.round(utilization)+'% used'}</span><span>{selectedCard?'Individual card':creditCards.length+' cards'}</span></div>
            </>}
          </div>
              </button>
              <button type="button" aria-label={actionLabel} title={actionLabel} tabIndex={index===currentIndex?0:-1}
                className="absolute right-2 top-2 z-10 grid h-11 w-11 place-items-center rounded-xl hover:bg-black/10 focus-visible:outline focus-visible:outline-2"
                onClick={()=>{if(index!==currentIndex||Date.now()<ignoreClick.current)return;setDetail(index===0?{kind:'balance'}:selectedCard?{kind:'history',cardName:selectedCard.name}:{kind:'usage'});}}>
                <ActionIcon size={23}/>
              </button>
              </div>;
            })}
          </div>
        </div>
        <div className="balance-carousel-controls"><button type="button" aria-label="Previous card" disabled={currentIndex===0} onClick={()=>go(-1)}><ChevronLeft size={17}/></button><div className="balance-dots">{Array.from({length:cardCount},(_,i)=><button type="button" key={i} aria-label={`Show card ${i+1}`} aria-current={i===currentIndex?'true':undefined} className={i===currentIndex?'active':''} onClick={()=>setCardIndex(i)}/>)}</div><button type="button" aria-label="Next card" disabled={currentIndex===cardCount-1} onClick={()=>go(1)}><ChevronRight size={17}/></button></div>
      </section>
      <dialog ref={detailDialog} aria-label={detailTitle} onClose={()=>setDetail(null)} onCancel={()=>setDetail(null)}
        onClick={e=>{if(e.target===e.currentTarget)setDetail(null);}}
        className="fixed inset-0 m-auto w-[calc(100%_-_24px)] max-w-md max-h-[85dvh] overflow-y-auto rounded-3xl border border-white/10 bg-[#17262b] p-5 text-slate-100 shadow-2xl backdrop:bg-black/70 backdrop:backdrop-blur-sm">
        <div className="flex items-start justify-between gap-3 mb-4"><h2 className="text-xl font-bold">{detailTitle}</h2><button type="button" aria-label="Close card details" className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-white/5" onClick={()=>setDetail(null)}><X size={20}/></button></div>
        {detail?.kind==='balance' && <div className="space-y-4">
          <div className="rounded-2xl bg-emerald-400/10 p-4"><p className="text-xs text-emerald-200">TOTAL BALANCE</p><strong className="text-2xl text-emerald-100">{formatINR(totalBalance,masked)}</strong></div>
          <section><h3 className="text-xs font-bold text-slate-400">CASH</h3>{moneyRow('Cash',accountBalances.cashBalance)}</section>
          <section><h3 className="text-xs font-bold text-slate-400">BANK ACCOUNTS</h3>{Object.entries(accountBalances.banks).map(([name,value])=>moneyRow(name,value))}</section>
          <section><h3 className="text-xs font-bold text-slate-400">WALLETS</h3>{Object.entries(accountBalances.wallets).map(([name,value])=>moneyRow(name,value))}</section>
        </div>}
        {detail?.kind==='usage' && <div className="space-y-4">
          <div className="rounded-2xl bg-white/5 p-3">{moneyRow('Total credit limit',creditSummary.limit)}{moneyRow('Total spent (recorded purchases)',creditCards.reduce((sum,card)=>sum+purchases(card.name),0))}{moneyRow('Total used (outstanding)',creditSummary.used)}{moneyRow('Available limit',creditSummary.limit-creditSummary.used)}</div>
          {creditCards.map(card=>{const limit=card.creditLimit??0;const used=accountBalances.creditCards[card.name]??card.openingBalance??0;return <section key={card.id} className="rounded-2xl border border-white/10 p-3"><h3 className="font-bold text-emerald-200">{card.name}</h3>{moneyRow('Credit limit',limit)}{moneyRow('Spent',purchases(card.name))}{moneyRow('Used',used)}{moneyRow('Available',limit-used)}<div className="credit-slide-meter"><span style={{width:masked?'0%':Math.min(100,Math.max(0,limit>0?used/limit*100:0))+'%'}}/></div></section>;})}
        </div>}
        {detail?.kind==='history' && <div className="space-y-2">{cardHistory.length ? cardHistory.map(tx=><TransactionCard key={tx.id} transaction={tx} categories={categories} loans={loans} masked={masked} onSelect={selected=>{setDetail(null);onSelectTransaction(selected);}} compact/>) : <p className="py-8 text-center text-sm text-slate-400">No transactions made with this card yet.</p>}</div>}
      </dialog>
      <section className="lux-quick-actions" aria-label="Quick actions">
        {([{label:'Income',Icon:ArrowDownLeft,action:onOpenIncome,tone:'income'},{label:'Expense',Icon:ArrowUpRight,action:onOpenExpense,tone:'expense'},{label:'Loan',Icon:Landmark,action:onOpenLoan,tone:'loan'},{label:'Accounts',Icon:Wallet,action:onOpenAccounts,tone:'accounts'}]).map(({label,Icon,action,tone})=><button key={label} type="button" onClick={action} className="lux-quick"><span className={`lux-quick-icon ${tone}`}><Icon size={23}/></span><span>{label}</span></button>)}
      </section>
      <section className="lux-panel">
        <div className="lux-section-heading"><div><p className="lux-kicker">ACTIVITY ANALYTICS</p><h3>Cash flow</h3></div><button type="button" onClick={onViewAllHistory} className="lux-icon-button" aria-label="View transaction history"><TrendingUp size={20}/></button></div>
        <div className="lux-flow-stats">
          <div><span><i className="lux-legend-dot income"/> Money in</span><strong>{formatINR(month.credit, masked)}</strong></div>
          <div><span><i className="lux-legend-dot expense"/> Money out</span><strong>{formatINR(month.debit, masked)}</strong></div>
        </div>
        {masked ? <p className="lux-hidden-chart">Cashflow chart hidden by privacy mode.</p> : <div className="lux-chart" aria-label="Monthly money in and money out">
          {months.map(item => <button key={item.key} type="button" aria-pressed={item.key === month.key} aria-label={`${formatMonthLabel(item.key)}: money in ${formatINR(item.credit)}, money out ${formatINR(item.debit)}`} onClick={() => setSelectedMonth(item.key)} className={`lux-chart-month ${item.key === month.key ? 'selected' : ''}`}><div className="lux-chart-track"><span className="lux-chart-bar income" style={{height: `${item.credit / maxFlow * 100}%`}}/><span className="lux-chart-bar expense" style={{height: `${item.debit / maxFlow * 100}%`}}/></div><span>{formatMonthLabel(item.key).split(' ')[0]}</span></button>)}
        </div>}
        <p className="lux-chart-caption">{formatMonthLabel(month.key)} · Includes loan receipts; excludes credit card repayments.</p>
      </section>

      <section className="lux-panel">
        <div className="lux-section-heading"><div><p className="lux-kicker">LIQUID ASSETS</p><h3>Where your money is</h3></div><button type="button" className="lux-text-action" onClick={onOpenAccounts}>Manage <ChevronRight size={15}/></button></div>
        <div className="lux-assets">
          {([{label:'Cash',Icon:Banknote,value:accountBalances.cashBalance},{label:'Banks',Icon:Landmark,value:Object.values(accountBalances.banks).reduce((a,b)=>a+b,0)},{label:'Wallets',Icon:Wallet,value:Object.values(accountBalances.wallets).reduce((a,b)=>a+b,0)}]).map(({label,Icon,value})=><div className="lux-asset-row" key={label}><span className="lux-asset-icon"><Icon size={19}/></span><span>{label}</span><strong>{formatINR(value,masked)}</strong></div>)}
        </div>
      </section>

      <section className="lux-panel">
        <div className="lux-section-heading">
          <div><h2 className="text-xl font-bold tracking-tight text-white">Recent Transactions</h2><p className="mt-0.5 text-[10px] text-slate-500">Your latest activity</p></div>
          <button type="button" onClick={onViewAllHistory} className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-full px-2.5 text-[11px] font-bold text-[#4ade80] hover:bg-emerald-400/10">View All <ChevronRight size={15}/></button>
        </div>
        {recentTransactions.length === 0 ? (
          <div className="glass-card rounded-3xl p-7 text-center">
            <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-emerald-400/20 bg-emerald-400/10 text-emerald-300"><Wallet className="h-6 w-6" /></div>
            <p className="text-sm font-bold text-slate-100">No transactions yet</p><p className="mt-1 text-xs text-slate-500">Your recent income and expenses will appear here.</p>
            <button type="button" onClick={onOpenQuickAdd} className="mt-4 min-h-10 rounded-xl bg-[#4ade80] px-5 text-xs font-extrabold text-[#07110b]">Add Entry</button>
          </div>
        ) : (
          <div className="grid grid-cols-1 gap-2.5">
            {recentTransactions.map((tx) => <TransactionCard key={tx.id} transaction={tx} categories={categories} loans={loans} masked={masked} onSelect={onSelectTransaction} compact />)}
          </div>
        )}
      </section>
    </div>
  );
};
