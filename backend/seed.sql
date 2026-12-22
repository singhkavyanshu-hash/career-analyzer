--
-- PostgreSQL database dump
--

\restrict Bka2Z4W1La8btcJd3vTr8CrgCDWNilDeJIChBoK7TjskoStwkrbCA6FN5c7N45d

-- Dumped from database version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)
-- Dumped by pg_dump version 16.16 (Ubuntu 16.16-0ubuntu0.24.04.1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Data for Name: careers; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.careers VALUES (1, 'Frontend Developer', 'Build responsive and interactive web applications.', '2026-11-07 23:25:33.191319', '["Master HTML and CSS", "Strengthen JavaScript", "Learn React", "Learn TypeScript", "Build and deploy projects"]');
INSERT INTO public.careers VALUES (2, 'Backend Developer', 'Develop server-side applications and APIs.', '2026-11-07 23:25:33.191319', '["Master JavaScript", "Learn Node.js", "Learn Express.js", "Master PostgreSQL", "Build REST APIs", "Learn authentication"]');
INSERT INTO public.careers VALUES (3, 'Full Stack Developer', 'Develop complete frontend and backend applications.', '2026-11-07 23:25:33.191319', '["Master HTML, CSS and JavaScript", "Learn React", "Learn Node.js and Express", "Master PostgreSQL", "Build full-stack projects", "Deploy applications"]');


--
-- Data for Name: skills; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.skills VALUES (1, 'html');
INSERT INTO public.skills VALUES (2, 'css');
INSERT INTO public.skills VALUES (3, 'javascript');
INSERT INTO public.skills VALUES (4, 'react');
INSERT INTO public.skills VALUES (5, 'typescript');
INSERT INTO public.skills VALUES (6, 'node.js');
INSERT INTO public.skills VALUES (7, 'express.js');
INSERT INTO public.skills VALUES (8, 'postgresql');
INSERT INTO public.skills VALUES (9, 'sql');
INSERT INTO public.skills VALUES (10, 'rest api');


--
-- Data for Name: career_skills; Type: TABLE DATA; Schema: public; Owner: postgres
--

INSERT INTO public.career_skills VALUES (3, 1, 3);
INSERT INTO public.career_skills VALUES (1, 1, 5);
INSERT INTO public.career_skills VALUES (3, 2, 3);
INSERT INTO public.career_skills VALUES (1, 2, 5);
INSERT INTO public.career_skills VALUES (3, 3, 5);
INSERT INTO public.career_skills VALUES (2, 3, 4);
INSERT INTO public.career_skills VALUES (1, 3, 5);
INSERT INTO public.career_skills VALUES (3, 4, 5);
INSERT INTO public.career_skills VALUES (1, 4, 5);
INSERT INTO public.career_skills VALUES (1, 5, 3);
INSERT INTO public.career_skills VALUES (3, 6, 5);
INSERT INTO public.career_skills VALUES (2, 6, 5);
INSERT INTO public.career_skills VALUES (3, 7, 4);
INSERT INTO public.career_skills VALUES (2, 7, 5);
INSERT INTO public.career_skills VALUES (3, 8, 4);
INSERT INTO public.career_skills VALUES (2, 8, 4);
INSERT INTO public.career_skills VALUES (3, 9, 3);
INSERT INTO public.career_skills VALUES (2, 9, 4);
INSERT INTO public.career_skills VALUES (3, 10, 4);
INSERT INTO public.career_skills VALUES (2, 10, 5);


--
-- Name: careers_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.careers_id_seq', 3, true);


--
-- Name: skills_id_seq; Type: SEQUENCE SET; Schema: public; Owner: postgres
--

SELECT pg_catalog.setval('public.skills_id_seq', 10, true);


--
-- PostgreSQL database dump complete
--

\unrestrict Bka2Z4W1La8btcJd3vTr8CrgCDWNilDeJIChBoK7TjskoStwkrbCA6FN5c7N45d

