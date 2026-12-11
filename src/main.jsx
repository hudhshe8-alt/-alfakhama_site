
import React, {useState, useEffect, useMemo} from 'react';
import {createRoot} from 'react-dom/client';
import {createClient} from '@supabase/supabase-js';
import './style.css';

const url = import.meta.env.VITE_SUPABASE_URL;
const key = import.meta.env.VITE_SUPABASE_ANON_KEY;
const db = url && key ? createClient(url,key) : null;

const ADMIN_ID = '710cd535-ef6a-426c-8a8d-5556d5ad903f';

const VAPID_PUBLIC_KEY =
  'BAfbAnB-QLVPDXcaKq0uJy3DlAWX8SEX1qB4obGRCm1aqKZ_saOylOt3-D_6QThHBnMQKv4kFZbkhUITazJAnOA';

async function sendSiteNotification(title, message) {
  try {
    if (!db) return;

    const {data} = await db.auth.getSession();
    const token = data?.session?.access_token;

    if (!token) return;

    const response = await fetch(
      `${url}/functions/v1/site-notifications`,
      {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'apikey': key,
          'Authorization': `Bearer ${token}`,
        },
        body: JSON.stringify({
          action: 'notify',
          title,
          message,
        }),
      }
    );

    if (!response.ok) {
      console.error('Notification request failed:', await response.text());
    }
  } catch (error) {
    console.error('Notification error:', error);
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - base64String.length % 4) % 4);
  const base64 = (base64String + padding)
    .replace(/-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);

  return Uint8Array.from(
    Array.from(rawData).map(char => char.charCodeAt(0))
  );
}

const money = n =>
  (Number(n)||0).toLocaleString('ar-LY',{maximumFractionDigits:2})+' د.ل';

function App(){
  const [session,setSession]=useState(null);
  const [role,setRole]=useState(null);
  const [profile,setProfile]=useState(null);

  const [email,setEmail]=useState('');
  const [password,setPassword]=useState('');

  const [recoveryMode,setRecoveryMode]=useState(false);
  const [newPassword,setNewPassword]=useState('');
  const [confirmPassword,setConfirmPassword]=useState('');

  const [tab,setTab]=useState('orders');
  const [marketers,setMarketers]=useState([]);
  const [orders,setOrders]=useState([]);
  const [payments,setPayments]=useState([]);

  const [name,setName]=useState('');
  const [phone,setPhone]=useState('');
  const [loginCode,setLoginCode]=useState('');
  const [marketerPassword,setMarketerPassword]=useState('');

  const [customerName,setCustomerName]=useState('');
  const [customerPhone,setCustomerPhone]=useState('');
  const [city,setCity]=useState('');
  const [district,setDistrict]=useState('');
  const [product,setProduct]=useState('');
  const [sale,setSale]=useState('');
  const [commission,setCommission]=useState('');
  const [date,setDate]=useState(new Date().toISOString().slice(0,10));

  const [payMarketer,setPayMarketer]=useState('');
  const [payAmount,setPayAmount]=useState('');

  const [notice,setNotice]=useState('');
  const [busy,setBusy]=useState(false);
  const [pushStatus,setPushStatus]=useState('لم يتم تفعيل الإشعارات');

  const msg=t=>{
    setNotice(t);
    setTimeout(()=>setNotice(''),5000);
  };

  // تفعيل إشعارات هاتف الإدارة
  const enablePush = async () => {
    try {
      if (!('serviceWorker' in navigator) || !('PushManager' in window)) {
        return msg('الإشعارات غير مدعومة في هذا المتصفح');
      }

      if (!('Notification' in window)) {
        return msg('إشعارات الهاتف غير مدعومة');
      }

      if (!db) {
        return msg('تعذر الاتصال بقاعدة البيانات');
      }

      const {data: sessionData} = await db.auth.getSession();
      const token = sessionData?.session?.access_token;

      if (!token) {
        return msg('يرجى تسجيل الدخول أولاً');
      }

      if (Notification.permission === 'denied') {
        return msg('الإشعارات مرفوضة. فعّلها من إعدادات الهاتف');
      }

      const permission = await Notification.requestPermission();

      if (permission !== 'granted') {
        return msg('لم يتم السماح بالإشعارات');
      }

      const swUrl = new URL('sw.js', window.location.href);
      const registration = await navigator.serviceWorker.register(swUrl);

      await navigator.serviceWorker.ready;

      let subscription = await registration.pushManager.getSubscription();

      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(VAPID_PUBLIC_KEY)
        });
      }

      const response = await fetch(
        `${url}/functions/v1/site-notifications`,
        {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'apikey': key,
            'Authorization': `Bearer ${token}`
          },
          body: JSON.stringify({
            action: 'subscribe',
            subscription
          })
        }
      );

      const result = await response.json();

      if (!response.ok || !result.success) {
        throw new Error(result.error || 'تعذر حفظ اشتراك الهاتف');
      }

      setPushStatus('تم تفعيل الإشعارات بنجاح');
      msg('تم تفعيل إشعارات الهاتف بنجاح');

    } catch (error) {
      console.error('Push activation error:', error);
      msg('تعذر تفعيل الإشعارات: ' + error.message);
    }
  };

  const load=async(activeRole=role,activeProfile=profile)=>{
    if(!db || !session || !activeRole)return;

    setBusy(true);

    let queries;

    if(activeRole==='admin'){
      queries=await Promise.all([
        db.from('marketers').select('*').order('name'),
        db.from('orders').select('*').order('created_at',{ascending:false}),
        db.from('payments').select('*').order('paid_at',{ascending:false})
      ]);
    }else{
      queries=await Promise.all([
        Promise.resolve({data:activeProfile,error:null}),
        db.from('orders').select('*').order('created_at',{ascending:false}),
        db.from('payments').select('*').order('paid_at',{ascending:false})
      ]);
    }

    const [m,o,p]=queries;

    if(m.error || o.error || p.error){
      msg('تعذر تحميل البيانات: '+(m.error||o.error||p.error).message);
    }else{
      setMarketers(activeRole==='admin' ? m.data : [m.data]);
      setOrders(o.data||[]);
      setPayments(p.data||[]);
    }

    setBusy(false);
  };

  useEffect(()=>{
    if(!db)return;

    db.auth.getSession().then(({data})=>{
      setSession(data.session);

      if(window.location.hash.includes('type=recovery')){
        setRecoveryMode(true);
      }
    });

    const {data:{subscription}}=db.auth.onAuthStateChange((_event,s)=>{
      setSession(s);

      if(_event==='PASSWORD_RECOVERY'){
        setRecoveryMode(true);
      }
    });

    return ()=>subscription.unsubscribe();
  },[]);

  useEffect(()=>{
    let cancelled=false;

    const resolveAccount=async()=>{
      setRole(null);
      setProfile(null);

      if(!session){
        setMarketers([]);
        setOrders([]);
        setPayments([]);
        return;
      }

      if(session.user.id===ADMIN_ID){
        if(cancelled)return;
        setRole('admin');
        await load('admin',null);
        return;
      }

      const {data:person,error}=await db
        .from('marketers')
        .select('*')
        .eq('user_id',session.user.id)
        .maybeSingle();

      if(cancelled)return;

      if(error || !person || !person.is_active){
        await db.auth.signOut();
        msg('الحساب غير مفعّل أو غير مسجل كمسوق');
        return;
      }

      setProfile(person);
      setRole('marketer');
      await load('marketer',person);
    };

    resolveAccount();

    return ()=>{cancelled=true;};
  },[session]);

  const totals=useMemo(()=>{
    const sales=orders.reduce((a,x)=>a+Number(x.sale_amount||0),0);
    const commission=orders
      .filter(x=>x.status==='approved')
      .reduce((a,x)=>a+Number(x.commission_amount||0),0);
    const paid=payments.reduce((a,x)=>a+Number(x.amount||0),0);

    return {sales,commission,paid,left:commission-paid};
  },[orders,payments]);

  const personStats=id=>{
    const os=orders.filter(x=>x.marketer_id===id);
    const ps=payments.filter(x=>x.marketer_id===id);

    const comm=os
      .filter(x=>x.status==='approved')
      .reduce((a,x)=>a+Number(x.commission_amount||0),0);

    const paid=ps.reduce((a,x)=>a+Number(x.amount||0),0);

    return {
      sales:os.reduce((a,x)=>a+Number(x.sale_amount||0),0),
      comm,
      paid,
      left:comm-paid
    };
  };

  // استعادة كلمة المرور عبر البريد
  const sendReset=async()=>{
    if(!email.trim()){
      return msg('أدخل بريد الإدارة أولاً');
    }

    setBusy(true);

    const {error}=await db.auth.resetPasswordForEmail(
      email.trim().toLowerCase(),
      {
        redirectTo:window.location.origin+window.location.pathname
      }
    );

    setBusy(false);

    if(error)return msg('تعذر إرسال الرابط: '+error.message);

    msg('تم إرسال رابط استعادة كلمة المرور إلى بريدك');
  };

  // حفظ كلمة المرور الجديدة
  const saveNewPassword=async e=>{
    e.preventDefault();

    if(newPassword.length<8){
      return msg('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
    }

    if(newPassword!==confirmPassword){
      return msg('كلمتا المرور غير متطابقتين');
    }

    setBusy(true);

    const {error}=await db.auth.updateUser({
      password:newPassword
    });

    setBusy(false);

    if(error)return msg('تعذر تغيير كلمة المرور: '+error.message);

    setNewPassword('');
    setConfirmPassword('');
    setRecoveryMode(false);

    window.history.replaceState(
      {},
      document.title,
      window.location.pathname
    );

    msg('تم تغيير كلمة المرور بنجاح');
  };

  // تغيير كلمة المرور من داخل الإدارة
  const changeAdminPassword=async e=>{
    e.preventDefault();

    if(newPassword.length<8){
      return msg('كلمة المرور يجب أن تكون 8 أحرف على الأقل');
    }

    if(newPassword!==confirmPassword){
      return msg('كلمتا المرور غير متطابقتين');
    }

    setBusy(true);

    const {error}=await db.auth.updateUser({
      password:newPassword
    });

    setBusy(false);

    if(error)return msg('تعذر تغيير كلمة المرور: '+error.message);

    setNewPassword('');
    setConfirmPassword('');

    msg('تم تغيير كلمة مرور الإدارة بنجاح');
  };

  const doLogin = async e => {
    e.preventDefault();

    if (!db) {
      return msg('يلزم إعداد قاعدة البيانات أولاً');
    }

    const identifier = email.trim().toLowerCase();
    const safeCode = identifier.replace(/[^a-z0-9]/g, '');

    const loginEmail = identifier.includes('@')
      ? identifier
      : safeCode
        ? `marketer${safeCode}@gmail.com`
        : '';

    if (!loginEmail) {
      return msg('كود الدخول غير صالح');
    }

    setBusy(true);

    try {
      const { error } = await db.auth.signInWithPassword({
        email: loginEmail,
        password: password
      });

      if (error) {
        msg('كود الدخول أو كلمة المرور غير صحيحة');
      }

    } catch (error) {
      msg('حدث خطأ أثناء تسجيل الدخول: ' + error.message);

    } finally {
      setBusy(false);
    }
  };

  const addMarketer = async e => {
    e.preventDefault();

    if (!name.trim() || !loginCode.trim() || !marketerPassword) {
      return msg('أدخل الاسم وكود الدخول وكلمة المرور');
    }

    if (!db) return msg('تعذر الاتصال بقاعدة البيانات');

    setBusy(true);

    try {
      const { data: sessionData, error: sessionError } =
        await db.auth.getSession();

      if (sessionError || !sessionData.session) {
        setBusy(false);
        return msg('انتهت جلسة الإدارة، سجّل الدخول من جديد');
      }

      const { data, error } = await db.functions.invoke(
        'rapid-function',
        {
          body: {
            name: name.trim(),
            phone: phone.trim(),
            login_code: loginCode.trim(),
            password: marketerPassword
          },
          headers: {
            Authorization: `Bearer ${sessionData.session.access_token}`
          }
        }
      );

      if (error) {
        let details = error.message;

        try {
          const result = await error.context.json();
          details = result.error || result.message || JSON.stringify(result);
        } catch (e) {}

        setBusy(false);
        return msg('سبب الخطأ: ' + details);
      }

      if (!data?.success) {
        setBusy(false);
        return msg(data?.error || data?.message || 'تعذر إنشاء الحساب');
      }

      await sendSiteNotification(
        'مسوقة جديدة',
        `تم إنشاء حساب المسوقة: ${name.trim()}`
      );

      msg('تم إنشاء حساب المسوقة بنجاح');

      setName('');
      setPhone('');
      setLoginCode('');
      setMarketerPassword('');

      await load();

    } catch (err) {
      msg('حدث خطأ: ' + err.message);
    } finally {
      setBusy(false);
    }
  };

  const addOrder=async e=>{
    e.preventDefault();

    const s=Number(sale);
    const c=Number(commission);

    if(!customerName.trim() || !product.trim() || s<=0 ||
       commission==='' || c<0 || c>s){
      return msg('راجع بيانات الزبون والبيع والعمولة');
    }

    if (!profile?.id) {
      return msg('تعذر تحديد حساب المسوقة');
    }

    const {data:newOrder,error}=await db.from('orders').insert({
      customer_name:customerName.trim(),
      customer_phone:customerPhone.trim(),
      city:city.trim(),
      district:district.trim(),
      product:product.trim(),
      sale_amount:s,
      requested_commission:c,
      order_date:date,
      marketer_id:profile.id
    }).select('id').single();

    if(error)return msg('تعذر تسجيل الطلبية: '+error.message);

    // إرسال إشعار الإدارة عن الطلبية المسجلة
    try {
      const {data:sessionData} = await db.auth.getSession();
      const token = sessionData?.session?.access_token;

      if (token && newOrder?.id) {
        const response = await fetch(
          `${url}/functions/v1/site-notifications`,
          {
            method: 'POST',
            headers: {
              'Content-Type': 'application/json',
              'apikey': key,
              'Authorization': `Bearer ${token}`
            },
            body: JSON.stringify({
              action: 'new_order',
              order_id: newOrder.id
            })
          }
        );

        if (!response.ok) {
          console.error('New order notification failed:', await response.text());
        }
      }
    } catch (notificationError) {
      console.error('Notification error:', notificationError);
    }

    setCustomerName('');
    setCustomerPhone('');
    setCity('');
    setDistrict('');
    setProduct('');
    setSale('');
    setCommission('');

    msg('تم إرسال الطلبية للإدارة للمراجعة');
    load('marketer',profile);
  };

  const approveOrder=async o=>{
    const amount=Number(o.requested_commission||0);

    const {error}=await db.from('orders')
      .update({
        status:'approved',
        commission_amount:amount,
        approved_at:new Date().toISOString(),
        approved_by:ADMIN_ID
      })
      .eq('id',o.id);

    if(error)return msg('تعذر اعتماد الطلبية: '+error.message);

    await sendSiteNotification(
      'تم اعتماد طلبية',
      `تم اعتماد طلبية ${o.product} للزبون ${o.customer_name}`
    );

    msg('تم اعتماد الطلبية والعمولة');
    load('admin',null);
  };

  const rejectOrder=async o=>{
    const reason=prompt('اكتب سبب رفض الطلبية:');
    if(reason===null)return;

    const {error}=await db.from('orders')
      .update({
        status:'rejected',
        commission_amount:0,
        rejection_reason:reason
      })
      .eq('id',o.id);

    if(error)return msg('تعذر رفض الطلبية: '+error.message);

    await sendSiteNotification(
      'تم رفض طلبية',
      `تم رفض طلبية ${o.product} للزبون ${o.customer_name}`
    );

    msg('تم رفض الطلبية');
    load('admin',null);
  };

  const addPayment=async e=>{
    e.preventDefault();

    const amount=Number(payAmount);
    const stats=personStats(payMarketer);

    if(!payMarketer || amount<=0){
      return msg('أدخل المسوق والمبلغ');
    }

    if(amount>stats.left){
      return msg('المبلغ أكبر من الرصيد المتبقي للمسوق');
    }

    const {error}=await db.from('payments').insert({
      marketer_id:payMarketer,
      amount
    });

    if(error)return msg('تعذر تسجيل الدفعة: '+error.message);

    setPayAmount('');

    await sendSiteNotification(
      'دفعة جديدة',
      `تم تسجيل دفعة بقيمة ${money(amount)} للمسوقة ${marketers.find(m=>m.id===payMarketer)?.name||''}`
    );

    msg('تم تسجيل الدفعة');
    load('admin',null);
  };

  const toggleMarketer=async m=>{
    const {error}=await db.from('marketers')
      .update({is_active:!m.is_active})
      .eq('id',m.id);

    if(error)return msg('تعذر تعديل حالة الحساب: '+error.message);

    msg(m.is_active?'تم إيقاف الحساب':'تم تفعيل الحساب');
    load('admin',null);
  };

  const remove=async(table,id)=>{
    const label = table==='marketers' ? 'المسوقة وكل طلبياتها ودفعاتها المرتبطة' : table==='orders' ? 'الطلبية' : 'الدفعة';
    if(!confirm(`هل أنت متأكد من حذف ${label} نهائياً؟`))return;
    setBusy(true);
    try {
      const {error}=await db.from(table).delete().eq('id',id);
      if(error) throw error;
      msg(table==='marketers' ? 'تم حذف المسوقة وسجلاتها المرتبطة' : table==='orders' ? 'تم حذف الطلبية' : 'تم حذف الدفعة');
      await load('admin',null);
    } catch(error) {
      msg('تعذر الحذف: '+(error.message||'حدث خطأ غير معروف'));
    } finally {
      setBusy(false);
    }
  };

  if(!db){
    return <main className="shell">
      <h1>الفخامة <em>للمجوهرات</em></h1>
      <section className="panel">
        <h2>خطوة الإعداد مطلوبة</h2>
        <p>راجع إعدادات Supabase.</p>
      </section>
    </main>;
  }

  // صفحة إعادة تعيين كلمة المرور
  if(recoveryMode){
    return <main className="shell login">
      <h1>الفخامة <em>للمجوهرات</em></h1>
      <section className="panel">
        <h2>إعادة تعيين كلمة المرور</h2>

        {notice&&<div className="notice">{notice}</div>}

        <form onSubmit={saveNewPassword}>
          <label>كلمة المرور الجديدة
            <input
              type="password"
              value={newPassword}
              onChange={e=>setNewPassword(e.target.value)}
              minLength="8"
              required
            />
          </label>

          <label>تأكيد كلمة المرور
            <input
              type="password"
              value={confirmPassword}
              onChange={e=>setConfirmPassword(e.target.value)}
              minLength="8"
              required
            />
          </label>

          <button disabled={busy}>
            {busy?'جارٍ الحفظ...':'حفظ كلمة المرور الجديدة'}
          </button>
        </form>
      </section>
    </main>;
  }

  if(!session){
    return <main className="shell login">
      <h1>الفخامة <em>للمجوهرات</em></h1>
      <section className="panel">
        <h2>دخول الإدارة والمسوقات</h2>

        {notice&&<div className="notice">{notice}</div>}

        <form onSubmit={doLogin}>
          <label>البريد الإلكتروني أو كود الدخول
            <input
              value={email}
              onChange={e=>setEmail(e.target.value)}
              placeholder="أدخل البريد أو كود المسوقة"
              required
            />
          </label>

          <label>كلمة المرور
            <input
              type="password"
              value={password}
              onChange={e=>setPassword(e.target.value)}
              required
            />
          </label>

          <button>دخول</button>

          <button
            type="button"
            className="ghost"
            onClick={sendReset}
            disabled={busy}
          >
            {busy?'جارٍ الإرسال...':'نسيت كلمة المرور؟'}
          </button>
        </form>
      </section>
    </main>;
  }

  if(!role){
    return <main className="shell">
      <p>جارٍ التحقق من الحساب وتحميل البيانات...</p>
    </main>;
  }

  return <main className="shell">
    <header>
      <div>
        <h1>الفخامة <em>للمجوهرات</em></h1>
        <p>{role==='admin'?'لوحة إدارة المسوقين والعمولات':'حساب المسوقة: '+(profile?.name||'')}</p>
      </div>

      <button className="ghost" onClick={()=>db.auth.signOut()}>
        خروج
      </button>
    </header>

    {notice&&<div className="notice">{notice}</div>}

    <section className="stats">
      <article><small>إجمالي المبيعات</small><b>{money(totals.sales)}</b></article>
      <article><small>العمولات المعتمدة</small><b>{money(totals.commission)}</b></article>
      <article><small>المدفوع</small><b>{money(totals.paid)}</b></article>
      <article><small>المتبقي</small><b>{money(totals.left)}</b></article>
    </section>

    {role==='admin' && <>
      <nav>
        {[['orders','الطلبيات'],['marketers','المسوقون'],['payments','الدفعات'],['settings','الإعدادات']].map(([v,t])=>
          <button key={v} className={tab===v?'active':''} onClick={()=>setTab(v)}>
            {t}
          </button>
        )}
      </nav>

      {tab==='settings' && <>
        <section className="panel">
          <h2>إعدادات الإدارة</h2>

          <h3>إشعارات الهاتف</h3>
          <p className="hint">{pushStatus}</p>
          <button type="button" onClick={enablePush} disabled={busy}>
            تفعيل إشعارات الهاتف
          </button>

          <h3>تغيير كلمة المرور</h3>

          <form onSubmit={changeAdminPassword}>
            <label>كلمة المرور الجديدة
              <input
                type="password"
                value={newPassword}
                onChange={e=>setNewPassword(e.target.value)}
                minLength="8"
                required
              />
            </label>

            <label>تأكيد كلمة المرور الجديدة
              <input
                type="password"
                value={confirmPassword}
                onChange={e=>setConfirmPassword(e.target.value)}
                minLength="8"
                required
              />
            </label>

            <button disabled={busy}>
              {busy?'جارٍ الحفظ...':'حفظ كلمة المرور الجديدة'}
            </button>
          </form>
        </section>
      </>}

      {tab==='marketers' && <>
        <section className="panel">
          <h2>إضافة مسوقة</h2>
          <form className="inline" onSubmit={addMarketer}>
            <input placeholder="اسم المسوقة" value={name} onChange={e=>setName(e.target.value)} required/>
            <input placeholder="رقم الهاتف" value={phone} onChange={e=>setPhone(e.target.value)}/>
            <input placeholder="كود الدخول" value={loginCode} onChange={e=>setLoginCode(e.target.value)} required/>
            <input type="password" placeholder="كلمة المرور" value={marketerPassword} onChange={e=>setMarketerPassword(e.target.value)} required/>
            <button disabled={busy}>إنشاء حساب المسوقة</button>
          </form>
        </section>

        <section className="panel">
          <h2>كشف المسوقات</h2>
          {marketers.map(m=>{
            const s=personStats(m.id);

            return <div className="item" key={m.id}>
              <div>
                <b>{m.name}</b>
                <small>{m.phone||'بدون رقم'}</small>
                <small>مبيعات: {money(s.sales)}</small>
                <small>عمولة: {money(s.comm)} · مدفوع: {money(s.paid)} · متبقي: {money(s.left)}</small>
                <small>الحالة: {m.is_active?'مفعّلة':'موقوفة'}</small>
              </div>
              <div className="inline">
                <button className="ghost" onClick={()=>toggleMarketer(m)} disabled={busy}>
                  {m.is_active?'إيقاف':'تفعيل'}
                </button>
                <button className="danger" onClick={()=>remove('marketers',m.id)} disabled={busy}>حذف المسوقة</button>
              </div>
            </div>;
          })}
          {!marketers.length&&<p>لا توجد مسوقات.</p>}
        </section>
      </>}

      {tab==='orders' && <>
        <section className="panel">
          <h2>الطلبيات الواردة</h2>
          {orders.map(o=>{
            const m=marketers.find(x=>x.id===o.marketer_id);

            return <div className="item" key={o.id}>
              <div>
                <b>{o.customer_name||'بدون اسم'} — {m?.name||'مسوقة'}</b>
                <small>{o.customer_phone} · {o.city} · {o.district}</small>
                <small>{o.product} · {o.order_date}</small>
                <small>البيع: {money(o.sale_amount)}</small>
                <small>العمولة المطلوبة: {money(o.requested_commission)}</small>
                <small>الحالة: {o.status==='pending'?'بانتظار المراجعة':o.status==='approved'?'معتمدة':'مرفوضة'}</small>
                {o.status==='rejected'&&<small>سبب الرفض: {o.rejection_reason||'غير محدد'}</small>}
                {o.status==='approved'&&<small>العمولة المعتمدة: {money(o.commission_amount)}</small>}
              </div>
              <div className="inline">
                {o.status==='pending'&&<>
                  <button onClick={()=>approveOrder(o)} disabled={busy}>اعتماد</button>
                  <button className="danger" onClick={()=>rejectOrder(o)} disabled={busy}>رفض</button>
                </>}
                <button className="danger" onClick={()=>remove('orders',o.id)} disabled={busy}>حذف الطلبية</button>
              </div>
            </div>;
          })}
          {!orders.length&&<p>لا توجد طلبيات.</p>}
        </section>
      </>}

      {tab==='payments' && <>
        <section className="panel">
          <h2>تسجيل دفعة لمسوقة</h2>
          <form onSubmit={addPayment}>
            <label>المسوقة
              <select value={payMarketer} onChange={e=>setPayMarketer(e.target.value)} required>
                <option value="">اختر المسوقة</option>
                {marketers.map(m=><option key={m.id} value={m.id}>{m.name}</option>)}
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
          {payments.map(p=><div className="item" key={p.id}>
            <div>
              <b>{marketers.find(m=>m.id===p.marketer_id)?.name||'مسوقة'}</b>
              <small>{money(p.amount)} · {new Date(p.paid_at).toLocaleDateString('ar-LY')}</small>
            </div>
            <button className="danger" onClick={()=>remove('payments',p.id)}>حذف</button>
          </div>)}
        </section>
      </>}
    </>}

    {role==='marketer' && <>
      <nav>
        <button className={tab==='orders'?'active':''} onClick={()=>setTab('orders')}>طلبية جديدة</button>
        <button className={tab==='history'?'active':''} onClick={()=>setTab('history')}>طلباتي</button>
      </nav>

      {tab==='orders' && <section className="panel">
        <h2>تسجيل طلبية زبون</h2>
        <form onSubmit={addOrder}>
          <label>اسم الزبون
            <input value={customerName} onChange={e=>setCustomerName(e.target.value)} required/>
          </label>
          <label>رقم هاتف الزبون
            <input value={customerPhone} onChange={e=>setCustomerPhone(e.target.value)}/>
          </label>
          <div className="inline">
            <label>المدينة
              <input value={city} onChange={e=>setCity(e.target.value)}/>
            </label>
            <label>المنطقة
              <input value={district} onChange={e=>setDistrict(e.target.value)}/>
            </label>
          </div>
          <label>المنتج
            <input value={product} onChange={e=>setProduct(e.target.value)} required/>
          </label>
          <div className="inline">
            <label>قيمة البيع بالدينار
              <input type="number" min="0.01" step="0.01" value={sale} onChange={e=>setSale(e.target.value)} required/>
            </label>
            <label>العمولة المطلوبة بالدينار
              <input type="number" min="0" step="0.01" value={commission} onChange={e=>setCommission(e.target.value)} required/>
            </label>
          </div>
          <label>التاريخ
            <input type="date" value={date} onChange={e=>setDate(e.target.value)}/>
          </label>
          <p className="hint">العمولة المقترحة: {money(commission)}</p>
          <p className="hint">لن تُضاف العمولة إلى رصيدك إلا بعد اعتماد الإدارة.</p>
          <button disabled={busy}>إرسال الطلبية للإدارة</button>
        </form>
      </section>}

      {tab==='history' && <section className="panel">
        <h2>طلباتي</h2>
        {orders.map(o=><div className="item" key={o.id}>
          <div>
            <b>{o.product}</b>
            <small>الزبون: {o.customer_name}</small>
            <small>البيع: {money(o.sale_amount)} · العمولة المطلوبة: {money(o.requested_commission)}</small>
            <small>الحالة: {o.status==='pending'?'بانتظار الإدارة':o.status==='approved'?'تم الاعتماد':'مرفوضة'}</small>
            {o.status==='approved'&&<small>العمولة المعتمدة: {money(o.commission_amount)}</small>}
            {o.status==='rejected'&&<small>سبب الرفض: {o.rejection_reason||'غير محدد'}</small>}
          </div>
        </div>)}
        {!orders.length&&<p>لم تسجل أي طلبية حتى الآن.</p>}
      </section>}

      <section className="panel">
        <h2>دفعاتي</h2>
        {payments.map(p=><div className="item" key={p.id}>
          <b>{money(p.amount)}</b>
          <small>{new Date(p.paid_at).toLocaleDateString('ar-LY')}</small>
        </div>)}
        {!payments.length&&<p>لا توجد دفعات حتى الآن.</p>}
      </section>
    </>}

    <footer>{busy?'جارٍ تحديث البيانات…':'بياناتك محفوظة في قاعدة البيانات.'}</footer>
  </main>;
}

createRoot(document.getElementById('root')).render(<App/>);
