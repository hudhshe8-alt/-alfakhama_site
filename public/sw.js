self.addEventListener("push", event => {
  let data = {};

  try {
    data = event.data ? event.data.json() : {};
  } catch (error) {
    data = { title: "الفخامة للمجوهرات", body: "لديك إشعار جديد" };
  }

  event.waitUntil(
    self.registration.showNotification(
      data.title || "الفخامة للمجوهرات",
      {
        body: data.body || "لديك إشعار جديد",
        icon: "./icon-192.png",
        badge: "./icon-192.png"
      }
    )
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();

  event.waitUntil(
    clients.openWindow("./")
  );
});
