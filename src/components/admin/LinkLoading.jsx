"use client";
import {useLinkStatus} from 'next/link';
import LoadingSpinner from './LoadingSpinner';
export default function LinkLoading(){
 const {pending}=useLinkStatus();
 return pending?<LoadingSpinner className="panel-link-loading"/>:null;
}