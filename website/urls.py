from django.urls import path

from . import views

urlpatterns = [
    path('', views.home, name='home'),
    path('program/', views.program, name='program'),
    path('bra-att-veta/', views.info, name='info'),
    path('inbjudan/', views.invite, name='invite'),
]
