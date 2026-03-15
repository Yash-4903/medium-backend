import { Hono } from "hono";
import { PrismaClient } from "../generated/prisma/client";
import { withAccelerate } from "@prisma/extension-accelerate";
import { verify } from "hono/jwt";
import { createBlog, updateBlog} from "@yash4903/medium-common"

export const blog = new Hono<{
    Bindings:{
        DATABASE_URL: string,
        JWT_SECRET: string
    },
    Variables: {
        userId: string
  }
}>()

const prismaDb = (dbUrl: string) =>{
    const prisma =new PrismaClient({
        datasourceUrl: dbUrl
    }).$extends(withAccelerate())
    return prisma
}

blog.use("/*", async (c, next)=>{
  try {
    const authHeader = c.req.header("Authorization") || "";
    const token = authHeader.split(" ")[1];

    if (!token) {
      return c.json({ message: "no token provided" }, 403);
    }

    const user = await verify(token, c.env.JWT_SECRET, 'HS256') as { id: string };

    if (user) {
      c.set("userId", user.id);
      await next();
    } else {
      return c.json({ message: "invalid user" }, 403);
    }
  } catch (e) {
    return c.json({ message: "unauthorized" }, 403);
  }
})


blog.post("/", async (c)=>{
  const prisma = prismaDb(c.env.DATABASE_URL)
  const authorId = c.get('userId')
  const body = await c.req.json()
  const {success} = createBlog.safeParse(body)
    if(!success){
      return c.json({message: "invalid inputs"},411)
    }
  const post = await prisma.post.create({
    data:{
      title: body.title,
      content: body.content,
      authorId: authorId
    }
  })
  return c.json({id: post.id},201)
})

blog.put("/", async (c)=>{
  const prisma = prismaDb(c.env.DATABASE_URL)
  const userId = c.get("userId")
  const body = await c.req.json()
  const {success} = updateBlog.safeParse(body)
    if(!success){
      return c.json({message: "invalid inputs"},411)
    }
  const updatePost = await prisma.post.update({
    where:{
        id: body.id,
        authorId: userId
    },
    data:{
        title: body.title,
        content: body.content
    }
  })
   return c.json({
    
    id: updatePost.id,
    message: "updated"
   })

})

blog.get("/bulk", async (c)=>{
  const prisma = prismaDb(c.env.DATABASE_URL)

  try{
    const posts = await prisma.post.findMany({
      select: {
        id: true,
        title: true,
        content: true,
        publishedAt: true,
        author:{
          select: {
            name: true
          }
        }
      }
    })
    return c.json({ blog: posts })
  }
  catch(e){
    
    return c.json({ message: "error while fetching"})
  }
})

blog.get("/:id", async (c)=>{
    const prisma = prismaDb(c.env.DATABASE_URL)
    const id = c.req.param('id')
    try{
        const blog = await prisma.post.findFirst({
        where:{
            id: id
        },
        select: {
        id: true,
        title: true,
        content: true,
        publishedAt: true,
        author:{
          select: {
            name: true
          }
        }
      }
    })
        return c.json({blog})
    }
    catch{
        return c.json({ message: "error while fetching"})
    }

})

