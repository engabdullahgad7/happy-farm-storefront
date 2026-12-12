--
-- PostgreSQL database dump
--

\restrict UQObpB43ew5I0Ls1fnTQuPpYJRsn3hTVnibyGOKjChkHiFnu20YT9e0PMVwqK7G

-- Dumped from database version 17.2
-- Dumped by pg_dump version 17.12 (Debian 17.12-0+deb13u1)

SET statement_timeout = 0;
SET lock_timeout = 0;
SET idle_in_transaction_session_timeout = 0;
SET transaction_timeout = 0;
SET client_encoding = 'UTF8';
SET standard_conforming_strings = on;
SELECT pg_catalog.set_config('search_path', '', false);
SET check_function_bodies = false;
SET xmloption = content;
SET client_min_messages = warning;
SET row_security = off;

--
-- Name: public; Type: SCHEMA; Schema: -; Owner: -
--

CREATE SCHEMA public;


--
-- Name: SCHEMA public; Type: COMMENT; Schema: -; Owner: -
--

COMMENT ON SCHEMA public IS 'standard public schema';


SET default_tablespace = '';

SET default_table_access_method = heap;

--
-- Name: orders; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.orders (
    order_number text NOT NULL,
    created_at timestamp with time zone DEFAULT now() NOT NULL,
    status text DEFAULT 'pending_confirmation'::text NOT NULL,
    customer_name text NOT NULL,
    phone text NOT NULL,
    zone_name text,
    total_egp numeric,
    data jsonb NOT NULL
);


--
-- Name: product_overrides; Type: TABLE; Schema: public; Owner: -
--

CREATE TABLE public.product_overrides (
    product_id text NOT NULL,
    payload jsonb NOT NULL,
    updated_at timestamp with time zone DEFAULT now() NOT NULL
);


--
-- Name: orders orders_phone_check; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.orders
    ADD CONSTRAINT orders_phone_check CHECK (((length(btrim(phone)) >= 8) AND (length(btrim(phone)) <= 20))) NOT VALID;


--
-- Name: orders orders_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.orders
    ADD CONSTRAINT orders_pkey PRIMARY KEY (order_number);


--
-- Name: orders orders_status_check; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.orders
    ADD CONSTRAINT orders_status_check CHECK ((status = ANY (ARRAY['pending_confirmation'::text, 'confirmed'::text, 'preparing'::text, 'delivered'::text]))) NOT VALID;


--
-- Name: orders orders_total_check; Type: CHECK CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE public.orders
    ADD CONSTRAINT orders_total_check CHECK (((total_egp IS NULL) OR (total_egp >= (0)::numeric))) NOT VALID;


--
-- Name: product_overrides product_overrides_pkey; Type: CONSTRAINT; Schema: public; Owner: -
--

ALTER TABLE ONLY public.product_overrides
    ADD CONSTRAINT product_overrides_pkey PRIMARY KEY (product_id);


--
-- Name: orders_created_at_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_created_at_idx ON public.orders USING btree (created_at DESC);


--
-- Name: orders_status_created_idx; Type: INDEX; Schema: public; Owner: -
--

CREATE INDEX orders_status_created_idx ON public.orders USING btree (status, created_at DESC);


--
-- PostgreSQL database dump complete
--

\unrestrict UQObpB43ew5I0Ls1fnTQuPpYJRsn3hTVnibyGOKjChkHiFnu20YT9e0PMVwqK7G

