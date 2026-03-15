import { Hono } from "hono";
import { PrismaClient } from "../generated/prisma/client";
import { withAccelerate } from "@prisma/extension-accelerate";
import { sign } from "hono/jwt";
import { signinInput, signupInput } from "@yash4903/medium-common"

export const user = new Hono<{
    Bindings: {
        DATABASE_URL: string,
        JWT_SECRET: string
    }
}>();

const prismaDB = (dbUrl: string) =>{
    const prisma = new PrismaClient({
        datasourceUrl: dbUrl
    }).$extends(withAccelerate())
    return prisma
}

user.post("/signup", async (c)=>{
  const prisma = prismaDB(c.env.DATABASE_URL)

  const body = await c.req.json()
  const {success} = signupInput.safeParse(body)
  if(!success){
    return c.json({message: "invalid inputs"},400)
  }

  const existingUser = await prisma.user.findUnique({
    where:{
      email: body.email
    }
  })

  if(existingUser){
    return c.json({message: "user already exist"})
  }

  const user  = await prisma.user.create({                          
    data:{
      email: body.email,
      name: body.name,
      password: body.password
    }
  })

  const jwt = await sign({id: user.id}, c.env.JWT_SECRET)

  return c.json({ jwt })


})


user.post("/signin", async (c)=>{
    const prisma = prismaDB(c.env.DATABASE_URL)
    const body = await c.req.json()
    const {success} = signinInput.safeParse(body)
    if(!success){
      return c.json({message: "invalid inputs"},411)
  }
    const user = await prisma.user.findUnique({
      where:{
        email: body.email,
        password: body.password
      }
    })

    if(!user){
      return c.json({message: "user not found"}, 403)
    }

    const jwt = await sign({id: user.id}, c.env.JWT_SECRET)
    return c.json({jwt})
})


