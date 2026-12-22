from django.contrib.auth.views import LogoutView
from django.urls import path

from . import auth

app_name = 'hosts'
urlpatterns = [
    path('logga-in/', auth.Login.as_view(), name='login'),
    path('logga-ut/', LogoutView.as_view(), name='logout'),   # POST only
]
