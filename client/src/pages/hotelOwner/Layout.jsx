import React, { useEffect } from 'react'
import NavBar from '../../components/hotelOwner/Navbar'
import Sidebar from '../../components/hotelOwner/Sidebar'
import { Outlet } from 'react-router-dom'
import { useAppContext } from '../../context/AppContext'

const Layout = () => {
  const {isOwner, ownerChecked, navigate} = useAppContext()

  useEffect(()=>
  {
    // Wait until we know who's signed in, then send non-hosts back to the home page.
    if(ownerChecked && !isOwner)
    {
      navigate('/')
    }

  },[isOwner, ownerChecked, navigate])

  if (!isOwner) return <div className='min-h-screen grid place-items-center text-gray-500'>Loading your dashboard…</div>

  return (
    <div className='flex flex-col min-h-screen'>
        <NavBar />

        <div className='flex flex-1'>
            <Sidebar />
            <div className='flex-1 min-w-0 p-4 pt-10 md:px-10'>
                <Outlet/>
            </div>
        </div>

    </div>
  )
}

export default Layout