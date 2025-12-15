from django.contrib import admin
from django.urls import path
from room import views

urlpatterns = [
    path("admin/", admin.site.urls),
    path("", views.index, name="index"),
    path("room/<str:room_name>/", views.room, name="room"),
]
