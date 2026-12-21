from django.urls import path

from . import views

# One address per page in both languages. /osa/ is the permanent address
# meant for the printed QR code.
urlpatterns = [
    path('', views.home, name='home'),
    path('program/', views.program, name='program'),
    path('bra-att-veta/', views.info, name='info'),
    path('inbjudan/', views.invite, name='invite'),
    path('osa/', views.rsvp, name='rsvp'),
    path('osa/tack/', views.receipt, name='receipt'),
    path('osa/mitt/', views.my_rsvp, name='my_rsvp'),
    path('osa/glom/', views.forget, name='forget'),
    path('osa/ny-lank/', views.recover, name='recover'),
]
