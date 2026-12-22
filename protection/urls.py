from django.urls import path, re_path

from . import views

app_name = 'protection'
urlpatterns = [
    path('kod/', views.code, name='code'),
    # The QR code on the card. The photos get a line of their own like it.
    re_path(r'^osa/(?P<code>[0-9]{6})/$', views.link, {'then': 'invite'}, name='card_link'),
]
