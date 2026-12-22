from django.urls import path

from . import views

urlpatterns = [
    path('osa/', views.rsvp, name='rsvp'),
    path('osa/tack/', views.receipt, name='receipt'),
    path('osa/mitt/', views.my_rsvp, name='my_rsvp'),
    path('osa/mitt/<str:token>/', views.open_link, name='open_link'),
    path('osa/glom/', views.forget, name='forget'),
    path('osa/ny-lank/', views.recover, name='recover'),
]
