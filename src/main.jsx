
import React, {useState, useEffect, useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {createClient} from '@supabase/supabase-js';
import './style.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url,key) : null;
const money = n => (Number(n)||0).toLocaleString('ar-LY',{maximumFractionDigits:2})+' د.ل';

function App(){
  const [session,setSession]=useState(null);
  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');
  const [tab,setTab]=useState('orders');
  const [marketers,setMarketers]=useState([]);
  const [orders,setOrders]=useState([]);
  const [payments,setPayments]=useState([]);

  const [name,setName]=useState('');
  const [phone,setPhone]=useState('');
  const [loginCode,setLoginCode]=useState('');
const [marketerPassword,setMarketerPassword]=useState('');
  const [marketer,setMarketer]=useState('');
  const [product,setProduct]=useState('');
  const [sale,setSale]=useState('');
  const [commission,setCommission]=useState('');
  const [date,setDate]=useState(new Date().toISOString().slice(0,10));

  const [payMarketer,setPayMarketer]=useState('');
  const [payAmount,setPayAmount]=useState('');
  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);

  const msg=t=>{
    setNotice(t);
    setTimeout(()=>setNotice(''),3500);
  };

  useEffect(()=>{
    if(!db)return;
    db.auth.getSession().then(({data})=>setSession(data.session));
    const {data:{subscription}}=db.auth.onAuthStateChange((_e,s)=>setSession(s));
    return ()=>subscription.unsubscribe();
  },[]);

  const load=async()=>{
    if(!db||!session)return;
    setBusy(true);
    const [m,o,p]=await Promise.all([
      db.from('marketers').select('*').order('name'),
      db.from('orders').select('*').order('created_at',{ascending:false}),
      db.from('payments').select('*').order('paid_at',{ascending:false})
    ]);
    if(m.error||o.error||p.error){
      msg('تعذر تحميل البيانات: '+(m.error||o.error||p.error).message);
    }else{
      setMarketers(m.data);
      setOrders(o.data);
      setPayments(p.data);
    }
    setBusy(false);
  };

  useEffect(()=>{load()},[session]);

  const totals=useMemo(()=>{
    const sales=orders.reduce((a,x)=>a+Number(x.sale_amount),0);
    const commission=orders.reduce((a,x)=>a+Number(x.commission_amount),0);
    const paid=payments.reduce((a,x)=>a+Number(x.amount),0);
    return {sales,commission,paid,left:commission-paid};
  },[orders,payments]);

  const doLogin=async e=>{
  e.preventDefault();
  if(!db)return msg('يلزم إعداد قاعدة البيانات أولاً');

  const identifier=email.trim().toLowerCase();
  const loginEmail=identifier.includes('@')
    ? identifier
    : `${identifier}@marketers.invalid`;

  const {data,error}=await db.auth.signInWithPassword({
    email:loginEmail,
    password
  });

  if(error)return msg('كود الدخول أو كلمة المرور غير صحيحة');

  if(data.user.id !== '710cd535-ef6a-426c-8a8d-5556d5ad903f'){
    const {data:profile,error:profileError}=await db
      .from('marketers')
      .select('id,is_active')
      .eq('user_id',data.user.id)
      .maybeSingle();

    if(profileError || !profile || !profile.is_active){
      await db.auth.signOut();
      return msg('هذا الحساب غير مفعّل أو غير مسجل كمسوق');
    }
  }
};
    e.preventDefault();
    if(!db)return msg('يلزم إعداد قاعدة البيانات أولاً');
    const {error}=await db.auth.signInWithPassword({email,password});
    if(error)msg(error.message);
  };

  const addMarketer=async e=>{
  e.preventDefault();

  if(!name.trim() || !loginCode.trim() || !marketerPassword){
    return msg('أدخل الاسم وكود الدخول وكلمة المرور');
  }

  setBusy(true);

  const {data,error}=await db.functions.invoke('rapid-function',{
    body:{
      name:name.trim(),
      phone:phone.trim(),
      login_code:loginCode.trim(),
      password:marketerPassword
    }
  });

  setBusy(false);

  if(error)return msg('تعذر إنشاء الحساب: '+error.message);
  if(data?.error)return msg(data.error);

    setName('');
  setPhone('');
  setLoginCode('');
  setMarketerPassword('');
  msg('تم إنشاء حساب المسوقة بنجاح');
  load();
};

const addOrder=async e=>{
  e.preventDefault();
  const s=Number(sale);
  const c=Number(commission);

  if(!marketer||!product.trim()||s<=0||commission===''||c<0||c>s){
    return msg('راجع قيمة البيع والعمولة بالدينار');
  }

  const {error}=await db.from('orders').insert({
    marketer_id:marketer,
    product:product.trim(),
    sale_amount:s,
    commission_rate:0,
    commission_amount:c,
    order_date:date
  });

  if(error)msg(error.message);
  else{
    setProduct('');
    setSale('');
    setCommission('');
    msg('تم تسجيل الطلبية والعمولة بالدينار');
    load();
  }
};
  
    e.preventDefault();
    const s=Number(sale);
    const c=Number(commission);

    if(!marketer||!product.trim()||s<=0||commission===''||c<0||c>s){
      return msg('راجع قيمة البيع والعمولة بالدينار');
    }

    const {error}=await db.from('orders').insert({
      marketer_id:marketer,
      product:product.trim(),
      sale_amount:s,
      commission_rate:0,
      commission_amount:c,
      order_date:date
    });

    if(error)msg(error.message);
    else{
      setProduct('');
      setSale('');
      setCommission('');
      msg('تم تسجيل الطلبية والعمولة بالدينار');
      load();
    }
  };

  const addPayment=async e=>{
    e.preventDefault();
    const a=Number(payAmount);
    if(!payMarketer||a<=0)return msg('أدخل المسوق والمبلغ');
    const {error}=await db.from('payments').insert({
      marketer_id:payMarketer,
      amount:a
    });
    if(error)msg(error.message);
    else{
      setPayAmount('');
      msg('تم تسجيل الدفعة');
      load();
    }
  };

  const remove=async(table,id)=>{
    if(!confirm('متأكد من الحذف؟'))return;
    const {error}=await db.from(table).delete().eq('id',id);
    if(error)msg(error.message);
    else load();
  };

  const personStats=id=>{
    const os=orders.filter(x=>x.marketer_id===id);
    const ps=payments.filter(x=>x.marketer_id===id);
    const comm=os.reduce((a,x)=>a+Number(x.commission_amount),0);
    const paid=ps.reduce((a,x)=>a+Number(x.amount),0);
    return {
      sales:os.reduce((a,x)=>a+Number(x.sale_amount),0),
      comm,paid,left:comm-paid
    };
  };

  if(!db)return <main className="shell"><h1>الفخامة <em>للمجوهرات</em></h1><section className="panel"><h2>خطوة الإعداد مطلوبة</h2><p>راجع إعدادات Supabase.</p></section></main>;

  if(!session)return <main className="shell login"><h1>الفخامة <em>للمجوهرات</em></h1><section className="panel"><h2>دخول الإدارة والمسوقات</h2><form onSubmit={doLogin}><label>البريد الإلكتروني أو كود الدخول<input type="text" placeholder="أدخل البريد أو كود المسوقة" value={email} onChange={e=>setEmail(e.target.value)} required/></label><label>كلمة المرور<input type="password" value={password} onChange={e=>setPassword(e.target.value)} required/></label><button>دخول</button></form></section></main>;

  return <main className="shell">
    <header>
      <div><h1>الفخامة <em>للمجوهرات</em></h1><p>لوحة إدارة المسوقين والعمولات</p></div>
      <button className="ghost" onClick={()=>db.auth.signOut()}>خروج</button>
    </header>

    {notice&&<div className="notice">{notice}</div>}

    <section className="stats">
      <article><small>إجمالي المبيعات</small><b>{money(totals.sales)}</b></article>
      <article><small>إجمالي العمولات</small><b>{money(totals.commission)}</b></article>
      <article><small>المدفوع للمسوقين</small><b>{money(totals.paid)}</b></article>
      <article><small>المتبقي</small><b>{money(totals.left)}</b></article>
    </section>

    <nav>
      {[['orders','الطلبيات'],['marketers','المسوقون'],['payments','الدفعات']].map(([v,t])=>
        <button className={tab===v?'active':''} onClick={()=>setTab(v)}>{t}</button>
      )}
    </nav>

    {tab==='marketers'&&<>
      <section className="panel">
        <h2>إضافة مسوق</h2>
        <form className="inline" onSubmit={addMarketer}>
  <input placeholder="اسم المسوقة" value={name} onChange={e=>setName(e.target.value)} required/>
  <input placeholder="رقم الهاتف" value={phone} onChange={e=>setPhone(e.target.value)}/>
  <input placeholder="كود الدخول" value={loginCode} onChange={e=>setLoginCode(e.target.value)} required/>
  <input type="password" placeholder="كلمة المرور" value={marketerPassword} onChange={e=>setMarketerPassword(e.target.value)} required/>
  <button disabled={busy}>إنشاء حساب المسوقة</button>
</form>
          
          
          
        
      </section>
      <section className="panel">
        <h2>كشف المسوقين</h2>
        {marketers.map(m=>{
          const s=personStats(m.id);
          return <div className="item">
            <div>
              <b>{m.name}</b>
              <small>{m.phone||'بدون رقم'}</small>
              <small>مبيعات: {money(s.sales)} · عمولة: {money(s.comm)} · مدفوع: {money(s.paid)} · متبقي: {money(s.left)}</small>
            </div>
            <button className="danger" onClick={()=>remove('marketers',m.id)}>حذف</button>
          </div>;
        })}
        {!marketers.length&&<p>لا يوجد مسوقون حتى الآن.</p>}
      </section>
    </>}

    {tab==='orders'&&<>
      <section className="panel">
        <h2>تسجيل طلبية</h2>
        <form onSubmit={addOrder}>
          <label>المسوق
            <select value={marketer} onChange={e=>setMarketer(e.target.value)} required>
              <option value="">اختر المسوق</option>
              {marketers.map(m=><option value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label>المنتج
            <input value={product} onChange={e=>setProduct(e.target.value)} required/>
          </label>
          <div className="inline">
            <label>قيمة البيع بالدينار
              <input type="number" min="0.01" step="0.01" value={sale} onChange={e=>setSale(e.target.value)} required/>
            </label>
            <label>العمولة بالدينار
              <input type="number" min="0" step="0.01" value={commission} onChange={e=>setCommission(e.target.value)} required/>
            </label>
            <label>التاريخ
              <input type="date" value={date} onChange={e=>setDate(e.target.value)}/>
            </label>
          </div>
          <p className="hint">العمولة المحددة: {money(commission===''?0:commission)}</p>
          <button>حفظ الطلبية</button>
        </form>
      </section>
      <section className="panel">
        <h2>سجل الطلبيات</h2>
        {orders.map(o=><div className="item">
          <div>
            <b>{marketers.find(m=>m.id===o.marketer_id)?.name||'مسوق محذوف'}</b>
            <small>{o.product} · {o.order_date}</small>
            <small>بيع: {money(o.sale_amount)} · عمولة: {money(o.commission_amount)}</small>
          </div>
          <button className="danger" onClick={()=>remove('orders',o.id)}>حذف</button>
        </div>)}
      </section>
    </>}

    {tab==='payments'&&<>
      <section className="panel">
        <h2>تسجيل دفعة لمسوق</h2>
        <form onSubmit={addPayment}>
          <label>المسوق
            <select value={payMarketer} onChange={e=>setPayMarketer(e.target.value)} required>
              <option value="">اختر المسوق</option>
              {marketers.map(m=><option value={m.id}>{m.name}</option>)}
            </select>
          </label>
          <label>المبلغ المدفوع بالدينار
            <input type="number" min="0.01" step="0.01" value={payAmount} onChange={e=>setPayAmount(e.target.value)} required/>
          </label>
          <button>تسجيل الدفعة</button>
        </form>
      </section>
      <section className="panel">
        <h2>سجل الدفعات</h2>
        {payments.map(p=><div className="item">
          <div>
            <b>{marketers.find(m=>m.id===p.marketer_id)?.name||'مسوق محذوف'}</b>
            <small>{money(p.amount)} · {new Date(p.paid_at).toLocaleDateString('ar-LY')}</small>
          </div>
          <button className="danger" onClick={()=>remove('payments',p.id)}>حذف</button>
        </div>)}
      </section>
    </>}

    <footer>{busy?'جارٍ تحديث البيانات…':'بياناتك محفوظة في قاعدة البيانات السحابية الخاصة بحسابك.'}</footer>
  </main>;
}

createRoot(document.getElementById('root')).render(<App/>);
